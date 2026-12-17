"""
Jalankan skrip ini di QGIS:
Plugins -> Python Console -> Show Editor -> Open Script -> Run Script

Skrip mencari raster bernama "*v", membuat kontur interval 25 meter,
dan menyimpannya sebagai GeoPackage.
"""

from qgis.core import (
    QgsProject,
    QgsRasterLayer,
    QgsRasterBandStats,
    QgsVectorLayer,
)
from qgis.utils import iface  # type: ignore[reportMissingImports]  # Available in QGIS's Python environment
import processing
from pathlib import Path


TARGET_NAME = "*v"
TARGET_CRS = "EPSG:32650"
INTERVAL = 25.0


def find_raster(name):
    if iface is not None:
        selected = iface.activeLayer()
        if isinstance(selected, QgsRasterLayer) and selected.isValid():
            return selected

    exact = [
        layer for layer in QgsProject.instance().mapLayers().values()
        if isinstance(layer, QgsRasterLayer) and layer.name() == name
    ]
    if exact:
        return exact[0]

    matches = [
        layer for layer in QgsProject.instance().mapLayers().values()
        if isinstance(layer, QgsRasterLayer) and name.strip("*").lower() in layer.name().lower()
    ]
    if len(matches) == 1:
        return matches[0]
    return None


raster = find_raster(TARGET_NAME)
if raster is None:
    raise RuntimeError("Layer raster '*v' tidak ditemukan di project QGIS.")

provider = raster.dataProvider()
band = 1
stats = provider.bandStatistics(
    band,
    QgsRasterBandStats.Min | QgsRasterBandStats.Max,
)

project_dir = Path(QgsProject.instance().homePath()) if QgsProject.instance().homePath() else Path.home()
output = project_dir / "Kontur_25m.gpkg"

params = {
    "INPUT": raster,
    "BAND": band,
    "INTERVAL": INTERVAL,
    "FIELD_NAME": "ELEV",
    "CREATE_3D": False,
    "IGNORE_NODATA": False,
    "NODATA": provider.sourceNoDataValue(band),
    "OFFSET": 0,
    "EXTRA": "",
    "OUTPUT": str(output),
}

if output.exists():
    params["OPTIONS"] = "-overwrite"

result = processing.run("gdal:contour", params)
contours = QgsVectorLayer(result["OUTPUT"], "Kontur 25 m", "ogr")
if not contours.isValid():
    raise RuntimeError("Kontur gagal dibuat.")

contours.setCrs(raster.crs())
QgsProject.instance().addMapLayer(contours)

print(
    "Kontur 25 m berhasil dibuat:",
    result["OUTPUT"],
    "| Elevasi DEM:",
    stats.minimumValue,
    "hingga",
    stats.maximumValue,
)
