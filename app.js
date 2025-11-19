// TODO: Replace with your Firebase project configuration
// Get this from: https://console.firebase.google.com/
const firebaseConfig = {
    apiKey: "AIzaSyCUP-Wtuul34IC5yn1cIp19Cq8egNovlpE",
    authDomain: "persistent-counter-amhk2.firebaseapp.com",
    databaseURL: "https://persistent-counter-amhk2-default-rtdb.firebaseio.com",
    projectId: "persistent-counter-amhk2",
    storageBucket: "persistent-counter-amhk2.firebasestorage.app",
    messagingSenderId: "654229224994",
    appId: "1:654229224994:web:e1b76558f6cf96ff9a947b"
};
// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// State
let userRole = null;
let userCity = null;

// Persistent 6-char ID
let userId = localStorage.getItem('taxi_user_id_v2');
if (!userId) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    userId = '';
    for (let i = 0; i < 6; i++) {
        userId += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    localStorage.setItem('taxi_user_id_v2', userId);
}

let map;
let markers = {};
let myMarker;

// City Coordinates
const cityCoords = {
    tripoli: [32.8872, 13.1913],
    benghazi: [32.1177, 20.0875],
    misrata: [32.3754, 15.0925],
    zawiya: [32.7522, 12.7278],
    sebha: [27.0377, 14.4283]
};

// Icons
const yellowTaxiIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-gold.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const ivecoIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-violet.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const passengerIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

// DOM Elements
const modalOverlay = document.getElementById('modal-overlay');
const startBtn = document.getElementById('start-btn');
const citySelect = document.getElementById('city-select');
const roleSelect = document.getElementById('role-select');
const statusIndicator = document.getElementById('status-indicator');
const statusText = document.getElementById('status-text');

// Event Listeners
startBtn.addEventListener('click', () => {
    userCity = citySelect.value;
    userRole = roleSelect.value;

    modalOverlay.style.display = 'none';
    statusIndicator.style.display = 'flex';

    initMap();
    startTracking();
});

function initMap() {
    const center = cityCoords[userCity] || cityCoords.tripoli;
    map = L.map('map').setView(center, 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // Listen for other users
    listenForUpdates();
}

function getMyIcon() {
    if (userRole === 'driver_yellow') return yellowTaxiIcon;
    if (userRole === 'driver_iveco') return ivecoIcon;
    return passengerIcon;
}

function startTracking() {
    if (!navigator.geolocation) {
        alert("المتصفح لا يدعم تحديد الموقع");
        return;
    }

    navigator.geolocation.watchPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;

            // Update my marker
            if (myMarker) {
                myMarker.setLatLng([lat, lng]);
            } else {
                myMarker = L.marker([lat, lng], { icon: getMyIcon() }).addTo(map)
                    .bindPopup(`أنت هنا (${userId})`).openPopup();

                // Center map on first location fix
                map.setView([lat, lng], 15);
            }

            // Update Firebase
            updateLocationInFirebase(lat, lng);
        },
        (error) => {
            console.error("Error getting location:", error);
            statusText.innerText = "خطأ في الموقع";
            statusText.style.color = "red";
        },
        {
            enableHighAccuracy: true,
            maximumAge: 30000,
            timeout: 27000
        }
    );
}

function updateLocationInFirebase(lat, lng) {
    db.ref('locations/' + userId).set({
        type: userRole,
        city: userCity,
        lat: lat,
        lng: lng,
        timestamp: firebase.database.ServerValue.TIMESTAMP,
        status: 'active',
        displayId: userId
    }).catch(err => {
        console.error("Firebase Write Error:", err);
    });
}

function listenForUpdates() {
    db.ref('locations').on('value', (snapshot) => {
        const users = snapshot.val();
        if (!users) return;

        // Clear markers that are no longer in the database
        Object.keys(markers).forEach(key => {
            if (!users[key] || users[key].city !== userCity || users[key].status !== 'active') {
                map.removeLayer(markers[key]);
                delete markers[key];
            }
        });

        Object.keys(users).forEach(key => {
            const user = users[key];

            // Filter logic
            if (key === userId) return; // Skip self
            if (user.city !== userCity) return; // Skip other cities
            if (user.status !== 'active') return; // Skip banned

            let shouldShow = false;
            let icon = passengerIcon;
            let popupText = '';

            // Matching Logic
            if (userRole === 'passenger_yellow' && user.type === 'driver_yellow') {
                shouldShow = true;
                icon = yellowTaxiIcon;
                popupText = `تاكسي صفراء (${user.displayId})`;
            } else if (userRole === 'passenger_iveco' && user.type === 'driver_iveco') {
                shouldShow = true;
                icon = ivecoIcon;
                popupText = `أفيكو (${user.displayId})`;
            } else if (userRole === 'driver_yellow' && user.type === 'passenger_yellow') {
                shouldShow = true;
                icon = passengerIcon;
                popupText = `راكب (${user.displayId})`;
            } else if (userRole === 'driver_iveco' && user.type === 'passenger_iveco') {
                shouldShow = true;
                icon = passengerIcon;
                popupText = `راكب (${user.displayId})`;
            }

            if (shouldShow) {
                if (markers[key]) {
                    markers[key].setLatLng([user.lat, user.lng]);
                } else {
                    markers[key] = L.marker([user.lat, user.lng], { icon: icon })
                        .addTo(map)
                        .bindPopup(popupText);
                }
            }
        });
    });
}

// Handle disconnect
window.addEventListener('beforeunload', () => {
    // Optional: Remove user on close. 
    // Better: Use onDisconnect() for cleaner removal if internet cuts
    db.ref('locations/' + userId).onDisconnect().remove();
});
