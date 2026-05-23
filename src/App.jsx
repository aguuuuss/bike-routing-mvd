import { useState, useEffect } from 'react'


import axios from 'axios'

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  Polyline,
  useMapEvents
} from 'react-leaflet'

import 'leaflet/dist/leaflet.css'

function ClickHandler({
  userLocation,
  setPoints,
}) {
  useMapEvents({
    click(e) {
      if (!userLocation) return

      setPoints([
        {
          lat: userLocation[0],
          lng: userLocation[1],
        },
        e.latlng,
      ])
    },
  })

  return null
}

function RecenterMap({ userLocation }) {
  const map = useMap()

  useEffect(() => {
    if (userLocation) {
      map.setView(userLocation, 15)
    }
  }, [userLocation])

  return null
}

export default function App() {
  const [bikeLanes, setBikeLanes] = useState([])
  const [userLocation, setUserLocation] = useState(null)
  const [points, setPoints] = useState([])
  const [route, setRoute] = useState([])
  const [routeInfo, setRouteInfo] = useState(null)
  const [search, setSearch] = useState('') 
  const [searchResults, setSearchResults] = useState([])
  const [steps, setSteps] = useState([])
  const [bikeLanePercentage, setBikeLanePercentage] =
  useState(0)
  const [searchTimeout, setSearchTimeout] = useState(null)
  const [routeMode, setRouteMode] = useState('fast')
  const [darkMode, setDarkMode] = useState(true)

  async function searchPlace(query) {
  if (!query) return

  try {
    await new Promise(resolve =>
      setTimeout(resolve, 300)
    )
    const response = await fetch(
      `https://photon.komoot.io/api/?q=${query}`
    )
    
     const data = await response.json()

setSearchResults(data.features)

  } catch (error) {
    console.error(error)
  }
}
 useEffect(() => {
  async function fetchBikeLanes() {
    const query = `
[out:json];

(
  way["highway"="cycleway"](around:5000,-34.9011,-56.1645);
  way["cycleway"](around:5000,-34.9011,-56.1645);
  way["bicycle"="designated"](around:5000,-34.9011,-56.1645);
);

out geom;
`

    const response = await fetch(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        body: query,
      }
    )

    const data = await response.json()

    const lanes = data.elements.map((lane) =>
      lane.geometry.map((point) => [
        point.lat,
        point.lon,
      ])
    )

    setBikeLanes(lanes)
  }

  fetchBikeLanes()
}, [])
useEffect(() => {
  const watchId =
    navigator.geolocation.watchPosition(
      (position) => {
        setUserLocation([
          position.coords.latitude,
          position.coords.longitude,
        ])
      },

      (error) => {
        console.error(error)
      },

      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 5000,
      }
    )

  return () => {
    navigator.geolocation.clearWatch(watchId)
  }
}, [])
  const [loadingRoute, setLoadingRoute] =
    useState(false)
function calculateBikeLanePercentage(
  routePoints,
  bikeLanes
) {
  let nearBikeLane = 0

  routePoints.forEach((routePoint) => {
    const isNear = bikeLanes.some((lane) =>
      lane.some((lanePoint) => {
        const latDiff = Math.abs(
          routePoint[0] - lanePoint[0]
        )

        const lngDiff = Math.abs(
          routePoint[1] - lanePoint[1]
        )

        return (
          latDiff < 0.0007 &&
          lngDiff < 0.0007
        )
      })
    )

    if (isNear) {
      nearBikeLane++
    }
  })

  return Math.round(
    (nearBikeLane / routePoints.length) * 100
  )
}   
  async function getRoute(start, end, mode = 'fast') {
    if (loadingRoute) return

    setLoadingRoute(true)
    const apiKey = import.meta.env.VITE_ORS_API_KEY

    try {
      const response = await axios.post(
        'https://api.openrouteservice.org/v2/directions/cycling-regular/geojson',
        {
 
          coordinates: [
           [start.lng, start.lat],
            [end.lng, end.lat],
            setLoadingRoute(false)
  ],

    options: {
    avoid_features:
      mode === 'safe'
        ? ['steps', 'ferries']
        : [],

    profile_params: {
      weightings: {
        green: {
          factor:
            mode === 'cycleway'
              ? 1
              : 0
        },

        quiet: {
          factor:
            mode === 'safe'
              ? 1
              : 0
      }
    }
  }
},
        
          headers: {
            Authorization: apiKey,
            'Content-Type': 'application/json',
          },
        }
      )

      const summary =
  response.data.features[0].properties.summary

  const routeSteps =
  response.data.features[0].properties.segments[0].steps

setSteps(routeSteps)

      setRouteInfo(summary)

      const coordinates =
        response.data.features[0].geometry.coordinates

      const routePoints = coordinates.map(coord => [
        coord[1],
        coord[0],
      ])

      setRoute(routePoints)
      const percentage =
        calculateBikeLanePercentage(
          routePoints,
          bikeLanes
        )

setBikeLanePercentage(percentage)

    } catch (error) {
      console.error(error)
      setLoadingRoute(false)
    }
  }

  async function handleSetPoints(newPoints) {
    setPoints(newPoints)

    if (newPoints.length === 2) {
      await getRoute(
        newPoints[0],
        newPoints[1],
        routeMode
      )
    } else {
      setRoute([])
      setRouteInfo(null)
    }
  }

  return (
  <div
    style={{
      display: 'flex',
      height: '100vh',
      width: '100%',
    }}
  >
    <div
      style={{
        width: '320px',
        background: darkMode ? '#111' : '#f5f6fa',
        color: darkMode ? 'white' : '#111',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
      }}
    >
      <div>
        <h1
          style={{
            margin: 0,
            fontSize: '28px',
          }}
        >
          MVD Ride 🚲
        </h1>

        <p
          style={{
            opacity: 0.7,
          }}
        >
          Navegación para bicis y monopatines
        </p>
        <div
  style={{
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  }}
>
  <input
    type="text"
    placeholder="Buscar lugar..."
    value={search}
    onChange={(e) => {
  const value = e.target.value

  setSearch(value)

  if (searchTimeout) {
    clearTimeout(searchTimeout)
  }

  const timeout = setTimeout(() => {
    searchPlace(value)
  }, 500)

  setSearchTimeout(timeout)
}}
    style={{
      padding: '12px',
      borderRadius: '10px',
      border: 'none',
      outline: 'none',
      fontSize: '16px',
    }}
  />

  {searchResults.slice(0, 5).map((result, index) => (
    
    <button
      key={index}
      onClick={() => {
        const lon = result.geometry.coordinates[0]
        const lat = result.geometry.coordinates[1]

        setPoints([
          {
            lat: userLocation[0],
            lng: userLocation[1],
          },
          {
            lat,
            lng: lon,
          },
        ])

        getRoute(
          {
            lat: userLocation[0],
            lng: userLocation[1],
          },
          {
            lat,
            lng: lon,
          }
        )
      }}
      style={{
        padding: '10px',
        borderRadius: '10px',
        border: 'none',
        cursor: 'pointer',
        textAlign: 'left',
      }}
    >
      {result.properties.name}
    </button>
  ))}
</div>
      </div>

      {routeInfo ? (
        <div>
          <h2>Ruta actual</h2>

          <p>
            📏 {(routeInfo.distance / 1000).toFixed(2)} km
          </p>

          <p>
            ⏱️ {(routeInfo.duration / 60).toFixed(0)} min
          <p>
          🚲 Ciclovías:
          {bikeLanePercentage}%
        </p>
          </p>
        </div>
      ) : (
        <p>
          Tocá el mapa para elegir destino
        </p>
      )}

    <button
      onClick={() => {
        setRouteMode('safe')

        if (points.length === 2) {
          getRoute(points[0], points[1], 'safe')
        }
      }}
      style={{
        padding: '14px',
        borderRadius: '12px',
        border: 'none',
        background:
          routeMode === 'safe'
            ? '#00d084'
            : '#00b894',
        color: 'white',
        fontWeight: 'bold',
        cursor: 'pointer',
        fontSize: '16px',
      }}
    >
      Ruta segura 🚲
    </button>

    <button
      onClick={() => {
        setRouteMode('cycleway')

        if (points.length === 2) {
          getRoute(
            points[0],
            points[1],
            'cycleway'
          )
        }
      }}
      style={{
        padding: '14px',
        borderRadius: '12px',
        border: 'none',
        background:
          routeMode === 'cycleway'
            ? '#3498db'
            : '#0984e3',
        color: 'white',
        fontWeight: 'bold',
        cursor: 'pointer',
        fontSize: '16px',
      }}
    >
      Priorizar ciclovías
   </button>
      <div
  style={{
    marginTop: '20px',
    overflowY: 'auto',
    flex: 1,
  }}
>
  <h2>Indicaciones</h2>

  {steps.length === 0 ? (
    <p
      style={{
        opacity: 0.7,
      }}
    >
      Elegí un destino
    </p>
  ) : (
    steps.map((step, index) => (
      <div
        key={index}
        style={{
          background: '#1e1e1e',
          padding: '12px',
          borderRadius: '10px',
          marginBottom: '10px',
        }}
      >
        <p
          style={{
            margin: 0,
            fontWeight: 'bold',
          }}
        >
          {step.instruction}
        </p>

        <p
          style={{
            margin: '5px 0 0 0',
            opacity: 0.7,
            fontSize: '14px',
          }}
        >
          {(step.distance).toFixed(0)} metros
        </p>
      </div>
    ))
  )}
</div>  
    </div>

    <MapContainer
      center={userLocation || [-34.9011, -56.1645]}
      zoom={13}
      style={{
        height: '100vh',
        width: '100%',
      }}
    >
      
    <TileLayer
      attribution='&copy; OpenStreetMap contributors &copy; Stadia Maps'
      url={
        darkMode
          ? 'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}.png'
          : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
      }
    />

      <RecenterMap userLocation={userLocation} />

      <ClickHandler
        userLocation={userLocation}
        setPoints={handleSetPoints}
      />

      {bikeLanes.map((lane, index) => (
        <Polyline
          key={index}
          positions={lane}
          pathOptions={{
            color: '#00cec9',
            weight: 5,
            opacity: 0.9,
          }}
        />
      ))}

      {points.map((point, index) => (
        <Marker
          key={index}
          position={point}
        >
          <Popup>
            {index === 0
              ? 'Origen 🚲'
              : 'Destino 🛴'}
          </Popup>
        </Marker>
      ))}

      {route.length > 0 && (
        <Polyline
          positions={route}
          pathOptions={{
            color:
              routeMode === 'cycleway'
            ? '#0984e3'
            : routeMode === 'safe'
            ? '#00cec9'
            : '#00b894',
            weight: 6,
          }}
        />
      )}

      {userLocation && (
        <button
          onClick={() => {
            window.location.reload()
          }}
          style={{
            position: 'absolute',
            bottom: '20px',
            right: '20px',
            zIndex: 9999,
            padding: '12px',
            borderRadius: '50%',
            border: 'none',
            background: 'white',
            cursor: 'pointer',
            boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
            fontSize: '20px',
          }}
        >
          📍
        </button>
      )}
<div
  style={{
    position: 'absolute',
    bottom: '20px',
    left: '20px',
    zIndex: 2000,
  }}
>
  <button
    onClick={() => {
      setDarkMode(!darkMode)
    }}
    style={{
      width: '55px',
      height: '55px',

      borderRadius: '50%',
      border: 'none',

      background: darkMode
        ? '#2d3436'
        : 'white',

      color: darkMode
        ? 'white'
        : '#111',

      cursor: 'pointer',

      fontSize: '22px',

      boxShadow:
        '0 2px 10px rgba(0,0,0,0.3)',
    }}
  >
    {darkMode ? '☀️' : '🌙'}
  </button>
</div>
    </MapContainer>
  </div>
)
}