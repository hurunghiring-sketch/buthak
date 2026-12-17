import base64
import json
import queue
import re
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

from qgis.PyQt.QtCore import QBuffer, QIODevice, QObject, QSize, Qt, pyqtSignal, pyqtSlot
from qgis.PyQt.QtGui import QAction, QColor
from qgis.PyQt.QtWidgets import QMessageBox
from qgis.core import (
    QgsApplication,
    QgsCoordinateReferenceSystem,
    QgsCoordinateTransform,
    QgsGeometry,
    QgsJsonUtils,
    QgsMapRendererParallelJob,
    QgsMapSettings,
    QgsProject,
    QgsRasterLayer,
    QgsVectorLayer,
    QgsWkbTypes,
)


HOST = "127.0.0.1"
PORT = 8766
MAX_BODY_BYTES = 24 * 1024 * 1024
MAX_FEATURES = 25000
ALLOWED_ORIGINS = {"null", f"http://{HOST}:{PORT}", f"http://localhost:{PORT}"}


class BridgeController(QObject):
    request_received = pyqtSignal(str, object, object)

    def __init__(self, iface):
        super().__init__()
        self.iface = iface
        self.request_received.connect(
            self.handle_request, Qt.ConnectionType.QueuedConnection
        )

    @pyqtSlot(str, object, object)
    def handle_request(self, operation, payload, response_queue):
        try:
            if operation == "health":
                project = QgsProject.instance()
                result = {
                    "ok": True,
                    "project": project.fileName() or "Proyek belum disimpan",
                    "crs": project.crs().authid(),
                }
            elif operation == "list_layers":
                result = self.list_layers()
            elif operation == "export_layer":
                result = self.export_layer(payload["layer_id"])
            elif operation == "import_layer":
                result = self.import_layer(payload)
            elif operation == "export_basemap":
                result = self.export_basemap()
            else:
                raise ValueError("Operasi bridge tidak dikenal.")
            response_queue.put((200, result))
        except ValueError as error:
            response_queue.put((400, {"error": str(error)}))
        except Exception as error:
            traceback.print_exc()
            response_queue.put((500, {"error": str(error)}))

    @staticmethod
    def list_layers():
        project = QgsProject.instance()
        layers = []
        for layer in project.mapLayers().values():
            if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
                continue
            geometry_type = QgsWkbTypes.geometryType(layer.wkbType())
            if geometry_type == QgsWkbTypes.NullGeometry:
                continue
            layers.append({
                "id": layer.id(),
                "name": layer.name(),
                "crs": layer.crs().authid(),
                "geometry": QgsWkbTypes.displayString(layer.wkbType()),
                "feature_count": layer.featureCount(),
            })
        return {"layers": layers, "project_crs": project.crs().authid()}

    @staticmethod
    def export_layer(layer_id):
        project = QgsProject.instance()
        layer = project.mapLayer(layer_id)
        if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
            raise ValueError("Layer vektor tidak ditemukan di proyek QGIS.")
        if layer.featureCount() > MAX_FEATURES:
            raise ValueError(
                f"Layer memiliki lebih dari {MAX_FEATURES} fitur; kecilkan atau filter layer di QGIS."
            )
        target_crs = QgsCoordinateReferenceSystem("EPSG:4326")
        if not layer.crs().isValid():
            raise ValueError("CRS layer tidak valid; tetapkan CRS di QGIS terlebih dahulu.")
        transform = QgsCoordinateTransform(layer.crs(), target_crs, project)
        features = []
        for feature in layer.getFeatures():
            geometry = QgsGeometry(feature.geometry())
            if geometry.isNull() or geometry.isEmpty():
                continue
            geometry.transform(transform)
            attributes = json.loads(QgsJsonUtils.exportAttributes(feature))
            features.append({
                "type": "Feature",
                "id": feature.id(),
                "properties": attributes,
                "geometry": json.loads(geometry.asJson(7)),
            })
            if len(features) > MAX_FEATURES:
                raise ValueError(
                    f"Layer memiliki lebih dari {MAX_FEATURES} fitur; kecilkan atau filter layer di QGIS."
                )
        return {
            "type": "FeatureCollection",
            "name": layer.name(),
            "crs": "EPSG:4326",
            "features": features,
        }

    @staticmethod
    def import_layer(payload):
        project = QgsProject.instance()
        name = str(payload.get("name", "")).strip()[:120]
        source_id = str(payload.get("id", "web-layer"))
        features = payload.get("features")
        if not name:
            raise ValueError("Nama layer wajib diisi.")
        if not isinstance(features, list) or not features:
            raise ValueError("FeatureCollection kosong atau tidak valid.")
        if len(features) > MAX_FEATURES:
            raise ValueError(f"Maksimal {MAX_FEATURES} fitur per layer.")
        if payload.get("crs", "EPSG:4326") != "EPSG:4326":
            raise ValueError("Bridge menerima GeoJSON WGS84 (EPSG:4326) saja.")

        safe_id = re.sub(r"[^A-Za-z0-9._-]", "_", source_id)[:100] or "web-layer"
        output = Path(QgsApplication.qgisSettingsDirPath()) / "ruang-peta" / "webgis"
        output.mkdir(parents=True, exist_ok=True)
        filename = f"{safe_id}-{int(time.time() * 1000)}.geojson"
        target = output / filename
        temporary = target.with_suffix(".tmp")
        collection = {
            "type": "FeatureCollection",
            "name": name,
            "features": features,
        }
        temporary.write_text(
            json.dumps(collection, ensure_ascii=False), encoding="utf-8"
        )
        temporary.replace(target)

        layer = QgsVectorLayer(str(target), f"Web GIS · {name}", "ogr")
        if not layer.isValid():
            target.unlink(missing_ok=True)
            raise ValueError("QGIS tidak dapat membuka GeoJSON yang dikirim.")
        layer.setCustomProperty("ruang_peta/source_id", safe_id)
        project.addMapLayer(layer)

        for old_layer in list(project.mapLayers().values()):
            if old_layer.id() == layer.id():
                continue
            if old_layer.customProperty("ruang_peta/source_id", "") == safe_id:
                old_path = Path(old_layer.source().split("|", 1)[0])
                project.removeMapLayer(old_layer.id())
                try:
                    old_path.unlink(missing_ok=True)
                except OSError:
                    pass
        return {
            "ok": True,
            "layer_id": layer.id(),
            "name": layer.name(),
            "feature_count": layer.featureCount(),
            "path": str(target),
        }

    def export_basemap(self):
        project = QgsProject.instance()
        raster = next(
            (
                layer for layer in project.mapLayers().values()
                if isinstance(layer, QgsRasterLayer)
                and layer.isValid()
                and layer.name() == "Sentinel-2 komposit bebas awan RGB 10 m"
                and layer.providerType() == "gdal"
            ),
            None,
        )
        if raster is None:
            raise ValueError(
                "Raster Sentinel-2 lokal tidak ditemukan di proyek QGIS."
            )

        target_crs = QgsCoordinateReferenceSystem("EPSG:4326")
        transform = QgsCoordinateTransform(raster.crs(), target_crs, project)
        extent = transform.transformBoundingBox(raster.extent())
        local_vectors = [
            layer for layer in self.iface.mapCanvas().layers()
            if isinstance(layer, QgsVectorLayer)
            and layer.isValid()
            and layer.providerType() == "ogr"
        ]
        settings = QgsMapSettings()
        settings.setLayers(local_vectors + [raster])
        settings.setDestinationCrs(target_crs)
        settings.setOutputSize(QSize(1600, 1058))
        settings.setExtent(extent)
        settings.setBackgroundColor(QColor("#e8ece8"))

        job = QgsMapRendererParallelJob(settings)
        job.start()
        job.waitForFinished()
        image = job.renderedImage()
        if image.isNull():
            raise RuntimeError("QGIS gagal merender basemap offline.")

        buffer = QBuffer()
        if not buffer.open(QIODevice.OpenModeFlag.WriteOnly):
            raise RuntimeError("Gagal menyiapkan buffer gambar basemap.")
        if not image.save(buffer, "PNG"):
            buffer.close()
            raise RuntimeError("QGIS gagal mengenkode basemap sebagai PNG.")
        png_data = bytes(buffer.data())
        buffer.close()

        rendered_extent = settings.extent()
        return {
            "name": "Buthak Offline Basemap (Sentinel-2)",
            "crs": target_crs.authid(),
            "bounds": {
                "minX": rendered_extent.xMinimum(),
                "minY": rendered_extent.yMinimum(),
                "maxX": rendered_extent.xMaximum(),
                "maxY": rendered_extent.yMaximum(),
            },
            "width": image.width(),
            "height": image.height(),
            "png_base64": base64.b64encode(png_data).decode("ascii"),
            "sources": [layer.name() for layer in local_vectors + [raster]],
        }


class RequestHandler(BaseHTTPRequestHandler):
    server_version = "RuangPetaQGISBridge/1.1"

    def _origin_allowed(self):
        origin = self.headers.get("Origin")
        return origin is None or origin in ALLOWED_ORIGINS

    def _send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        origin = self.headers.get("Origin")
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.end_headers()
        self.wfile.write(body)

    def _call_qgis(self, operation, payload=None):
        result = queue.Queue(maxsize=1)
        self.server.controller.request_received.emit(operation, payload or {}, result)
        try:
            return result.get(timeout=60)
        except queue.Empty:
            return 504, {"error": "QGIS tidak merespons dalam 60 detik."}

    def _validate_host(self):
        allowed = {f"{HOST}:{PORT}", "localhost:8766", HOST, "localhost"}
        return self.headers.get("Host", "") in allowed

    def do_OPTIONS(self):
        if not self._origin_allowed() or not self._validate_host():
            self.send_error(403)
            return
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin", "null"))
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self):
        if not self._origin_allowed() or not self._validate_host():
            self._send_json(403, {"error": "Origin atau host tidak diizinkan."})
            return
        path = self.path.rstrip("/")
        if path == "/health":
            status, payload = self._call_qgis("health")
        elif path == "/api/layers":
            status, payload = self._call_qgis("list_layers")
        elif path == "/api/basemap":
            status, payload = self._call_qgis("export_basemap")
        elif path.startswith("/api/layers/") and path.endswith("/geojson"):
            layer_id = unquote(path[len("/api/layers/"):-len("/geojson")].strip("/"))
            status, payload = self._call_qgis("export_layer", {"layer_id": layer_id})
        else:
            status, payload = 404, {"error": "Endpoint tidak ditemukan."}
        self._send_json(status, payload)

    def do_POST(self):
        if not self._origin_allowed() or not self._validate_host():
            self._send_json(403, {"error": "Origin atau host tidak diizinkan."})
            return
        if self.path.rstrip("/") != "/api/layers":
            self._send_json(404, {"error": "Endpoint tidak ditemukan."})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_BODY_BYTES:
                self._send_json(413, {"error": "Ukuran kiriman harus di bawah 24 MB."})
                return
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            if payload.get("type") != "FeatureCollection":
                self._send_json(400, {"error": "Kirim GeoJSON FeatureCollection."})
                return
            status, result = self._call_qgis("import_layer", payload)
            self._send_json(status, result)
        except (json.JSONDecodeError, UnicodeDecodeError):
            self._send_json(400, {"error": "GeoJSON tidak valid."})
        except (ValueError, TypeError) as error:
            self._send_json(400, {"error": str(error)})
        except Exception as error:
            traceback.print_exc()
            self._send_json(500, {"error": str(error)})

    def log_message(self, format_string, *args):
        print(f"[RuangPetaQGIS] {self.address_string()} - {format_string % args}")


class OfflineGISBridge:
    def __init__(self, iface):
        self.iface = iface
        self.controller = None
        self.server = None
        self.server_thread = None
        self.action = None

    def initGui(self):
        self.action = QAction("Ruang Peta QGIS Bridge", self.iface.mainWindow())
        self.action.triggered.connect(self.show_status)
        self.iface.addPluginToMenu("&Ruang Peta", self.action)
        self.iface.addToolBarIcon(self.action)
        try:
            self.start_server()
            self.iface.messageBar().pushSuccess(
                "Ruang Peta", f"Bridge aktif di http://{HOST}:{PORT}"
            )
        except OSError as error:
            self.iface.messageBar().pushCritical(
                "Ruang Peta", f"Bridge gagal dijalankan: {error}"
            )

    def start_server(self):
        if self.server:
            return
        self.controller = BridgeController(self.iface)
        self.server = ThreadingHTTPServer((HOST, PORT), RequestHandler)
        self.server.controller = self.controller
        self.server.daemon_threads = True
        self.server_thread = threading.Thread(
            target=self.server.serve_forever,
            name="RuangPetaQGISBridge",
            daemon=True,
        )
        self.server_thread.start()

    def show_status(self):
        if self.server:
            QMessageBox.information(
                self.iface.mainWindow(),
                "Ruang Peta QGIS Bridge",
                f"Bridge aktif di http://{HOST}:{PORT}\n"
                "Buka Ruang Peta, pilih Hubungkan QGIS, lalu muat/kirim layer.",
            )
        else:
            QMessageBox.warning(
                self.iface.mainWindow(),
                "Ruang Peta QGIS Bridge",
                "Bridge tidak aktif. Periksa apakah port 8766 sedang digunakan.",
            )

    def unload(self):
        self.iface.removePluginMenu("&Ruang Peta", self.action)
        self.iface.removeToolBarIcon(self.action)
        if self.server:
            self.server.shutdown()
            self.server.server_close()
            self.server = None
        if self.server_thread and self.server_thread.is_alive():
            self.server_thread.join(timeout=3)
