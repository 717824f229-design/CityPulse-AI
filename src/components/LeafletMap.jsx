import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function LeafletMap({
  incidents = [],
  assets = [],
  center = [12.9716, 77.5946], // Default civic center coordinates
  zoom = 13,
  onLocationSelect = null,
  selectedLocation = null,
  height = '420px',
  interactive = true
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: center,
        zoom: zoom,
        zoomControl: interactive
      });

      // Dark theme tiles suitable for CityPulse
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        maxZoom: 19
      }).addTo(map);

      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;

      if (onLocationSelect) {
        map.on('click', (e) => {
          const { lat, lng } = e.latlng;
          onLocationSelect({ latitude: parseFloat(lat.toFixed(6)), longitude: parseFloat(lng.toFixed(6)) });
        });
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update markers whenever incidents, assets, or selected location change
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    // 1. Render Incident Markers
    incidents.forEach((inc) => {
      if (inc.latitude && inc.longitude) {
        let pinColor = '#3b82f6'; // P3 blue
        if (inc.priority_level === 'P1') pinColor = '#ef4444'; // Red
        else if (inc.priority_level === 'P2') pinColor = '#f59e0b'; // Amber
        else if (inc.status === 'RESOLVED' || inc.status === 'CLOSED') pinColor = '#10b981'; // Green

        const customIcon = L.divIcon({
          className: 'custom-leaflet-marker',
          html: `
            <div style="background-color: ${pinColor}; width: 24px; height: 24px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 8px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px; font-weight: bold;">
              ${inc.priority_level || '!'}
            </div>
          `,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });

        const marker = L.marker([inc.latitude, inc.longitude], { icon: customIcon });
        marker.bindPopup(`
          <div style="font-family: sans-serif; min-width: 180px; color: #0f172a;">
            <div style="font-size: 11px; font-weight: bold; color: ${pinColor}; text-transform: uppercase;">
              ${inc.priority_level || 'P3'} • ${inc.status || 'Active'}
            </div>
            <div style="font-size: 13px; font-weight: bold; margin-top: 2px;">
              ${inc.title || inc.category}
            </div>
            <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
              ${inc.location_name || 'Location recorded'}
            </div>
            <div style="font-size: 11px; margin-top: 4px;">
              <strong>Dept:</strong> ${inc.department_name || 'Assigned department'}
            </div>
            ${inc.recurrence_detected ? '<div style="color: #dc2626; font-size: 10px; font-weight: bold; margin-top: 4px;">⚠️ Recurring Location</div>' : ''}
          </div>
        `);
        markersLayerRef.current.addLayer(marker);
      }
    });

    // 2. Render Infrastructure Assets
    assets.forEach((asset) => {
      if (asset.latitude && asset.longitude) {
        const assetIcon = L.divIcon({
          className: 'asset-marker',
          html: `
            <div style="background-color: #6366f1; width: 18px; height: 18px; border-radius: 3px; border: 2px solid white; box-shadow: 0 0 6px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; color: white; font-size: 8px;">
              ⚙️
            </div>
          `,
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        });

        const marker = L.marker([asset.latitude, asset.longitude], { icon: assetIcon });
        marker.bindPopup(`
          <div style="font-family: sans-serif; color: #0f172a;">
            <div style="font-size: 10px; color: #6366f1; font-weight: bold;">ASSET • ${asset.asset_code}</div>
            <div style="font-size: 12px; font-weight: bold;">${asset.name}</div>
            <div style="font-size: 11px; color: #64748b;">Type: ${asset.asset_type} | Cond: ${asset.condition}</div>
          </div>
        `);
        markersLayerRef.current.addLayer(marker);
      }
    });

    // 3. Render Selected Location Pin if in picker mode
    if (selectedLocation && selectedLocation.latitude && selectedLocation.longitude) {
      const selectIcon = L.divIcon({
        className: 'select-marker',
        html: `
          <div style="background-color: #ec4899; width: 28px; height: 28px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 12px rgba(236,72,153,0.8); display: flex; align-items: center; justify-content: center; color: white; font-size: 12px; animation: pulse 2s infinite;">
            📍
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([selectedLocation.latitude, selectedLocation.longitude], { icon: selectIcon });
      marker.bindPopup('<strong>Selected Civic Location</strong>');
      markersLayerRef.current.addLayer(marker);
      mapInstanceRef.current.panTo([selectedLocation.latitude, selectedLocation.longitude]);
    } else if (incidents.length > 0 && mapInstanceRef.current) {
      // Pan to first incident
      const first = incidents[0];
      if (first.latitude && first.longitude) {
        mapInstanceRef.current.setView([first.latitude, first.longitude], zoom);
      }
    }
  }, [incidents, assets, selectedLocation]);

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-slate-800 shadow-md" style={{ height }}>
      <div ref={mapContainerRef} className="w-full h-full z-0" />
      {onLocationSelect && (
        <div className="absolute top-3 left-3 z-10 px-3 py-1.5 bg-slate-900/90 backdrop-blur border border-slate-700 rounded-lg text-xs font-medium text-slate-300 shadow">
          Click anywhere on the map to place issue coordinates
        </div>
      )}
    </div>
  );
}
