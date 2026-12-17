def classFactory(iface):
    from .plugin import OfflineGISBridge
    return OfflineGISBridge(iface)
