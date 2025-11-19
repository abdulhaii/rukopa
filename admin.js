// TODO: Replace with your Firebase project configuration
// MUST MATCH app.js CONFIG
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
const auth = firebase.auth();

// DOM Elements
const loginSection = document.getElementById('login-section');
const dashboardSection = document.getElementById('dashboard-section');
const emailInput = document.getElementById('admin-email');
const passwordInput = document.getElementById('admin-password');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const loginError = document.getElementById('login-error');
const usersList = document.getElementById('users-list');
const cityFilter = document.getElementById('admin-city-filter');

// Filter Checkboxes
const filterPassengers = document.getElementById('filter-passengers');
const filterDrivers = document.getElementById('filter-drivers');
const filterYellow = document.getElementById('filter-yellow');
const filterIveco = document.getElementById('filter-iveco');

let allUsers = {};
let map;
let markers = {};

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

// Auth State Listener
auth.onAuthStateChanged((user) => {
    if (user) {
        loginSection.style.display = 'none';
        dashboardSection.style.display = 'block';

        // Init Map if not already
        if (!map) {
            setTimeout(initAdminMap, 100); // Delay to ensure container is visible
        }

        startListening();
    } else {
        loginSection.style.display = 'block';
        dashboardSection.style.display = 'none';
        usersList.innerHTML = '';
        allUsers = {};
    }
});

function initAdminMap() {
    map = L.map('admin-map').setView([32.8872, 13.1913], 10);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
}

// Login
loginBtn.addEventListener('click', () => {
    const email = emailInput.value;
    const password = passwordInput.value;

    loginError.style.display = 'none';
    loginBtn.innerText = 'جاري الدخول...';

    auth.signInWithEmailAndPassword(email, password)
        .catch((error) => {
            console.error(error);
            loginError.innerText = "خطأ في البريد أو كلمة المرور";
            loginError.style.display = 'block';
        })
        .finally(() => {
            loginBtn.innerText = 'دخول';
        });
});

// Logout
logoutBtn.addEventListener('click', () => {
    auth.signOut();
});

// Data Logic
function startListening() {
    db.ref('locations').on('value', (snapshot) => {
        allUsers = snapshot.val() || {};
        renderData();
    });
}

// Event Listeners for Filters
cityFilter.addEventListener('change', () => {
    if (map) {
        const coords = {
            tripoli: [32.8872, 13.1913],
            benghazi: [32.1177, 20.0875],
            misrata: [32.3754, 15.0925],
            zawiya: [32.7522, 12.7278],
            sebha: [27.0377, 14.4283]
        };
        if (cityFilter.value !== 'all' && coords[cityFilter.value]) {
            map.setView(coords[cityFilter.value], 12);
        }
    }
    renderData();
});

[filterPassengers, filterDrivers, filterYellow, filterIveco].forEach(el => {
    el.addEventListener('change', renderData);
});

function renderData() {
    usersList.innerHTML = '';

    // Clear Map Markers
    Object.keys(markers).forEach(key => map.removeLayer(markers[key]));
    markers = {};

    if (Object.keys(allUsers).length === 0) {
        usersList.innerHTML = '<div class="user-card"><h3>لا يوجد مستخدمين حالياً</h3></div>';
        return;
    }

    Object.keys(allUsers).forEach(key => {
        const user = allUsers[key];

        // 1. City Filter
        if (cityFilter.value !== 'all' && user.city !== cityFilter.value) return;

        // 2. Role/Type Filter
        const isDriver = user.type.includes('driver');
        const isPassenger = user.type.includes('passenger');
        const isYellow = user.type.includes('yellow');
        const isIveco = user.type.includes('iveco');

        if (isDriver && !filterDrivers.checked) return;
        if (isPassenger && !filterPassengers.checked) return;
        if (isYellow && !filterYellow.checked) return;
        if (isIveco && !filterIveco.checked) return;

        // Render to List
        renderUserCard(key, user);

        // Render to Map
        if (user.status === 'active' && map) {
            let icon = passengerIcon;
            if (user.type === 'driver_yellow') icon = yellowTaxiIcon;
            if (user.type === 'driver_iveco') icon = ivecoIcon;

            const marker = L.marker([user.lat, user.lng], { icon: icon })
                .addTo(map)
                .bindPopup(`
                    <b>${user.displayId || key}</b><br>
                    ${getTypeLabel(user.type)}<br>
                    ${getCityName(user.city)}
                `);
            markers[key] = marker;
        }
    });
}

function getTypeLabel(type) {
    if (type === 'driver_yellow') return 'سائق (تاكسي صفراء)';
    if (type === 'driver_iveco') return 'سائق (أفيكو)';
    if (type === 'passenger_yellow') return 'راكب (تاكسي صفراء)';
    if (type === 'passenger_iveco') return 'راكب (أفيكو)';
    return type;
}

function renderUserCard(key, user) {
    const userCard = document.createElement('div');
    userCard.className = 'user-card';

    const statusLabel = user.status === 'banned' ? '<span style="color:red">(محظور)</span>' : '<span style="color:green">(نشط)</span>';
    const cityLabel = getCityName(user.city);
    const displayId = user.displayId || key;

    userCard.innerHTML = `
        <div style="text-align: right;">
            <h3>${getTypeLabel(user.type)} - ${cityLabel}</h3>
            <p>الحالة: ${statusLabel}</p>
            <p style="font-size: 0.8rem; color: #ccc;">ID: ${displayId}</p>
        </div>
        <div style="display: flex; gap: 0.5rem;">
            ${user.status !== 'banned' ?
            `<button onclick="banUser('${key}')" class="btn btn-danger" style="background: #f59e0b;">حظر</button>` :
            `<button onclick="unbanUser('${key}')" class="btn btn-primary" style="width: auto;">فك الحظر</button>`
        }
            <button onclick="deleteUser('${key}')" class="btn btn-danger">حذف</button>
        </div>
    `;

    usersList.appendChild(userCard);
}

function getCityName(cityKey) {
    const names = {
        tripoli: 'طرابلس',
        benghazi: 'بنغازي',
        misrata: 'مصراتة',
        zawiya: 'الزاوية',
        sebha: 'سبها'
    };
    return names[cityKey] || cityKey;
}

window.banUser = function (userId) {
    if (confirm('هل أنت متأكد من حظر هذا المستخدم؟')) {
        db.ref('locations/' + userId + '/status').set('banned');
    }
};

window.unbanUser = function (userId) {
    db.ref('locations/' + userId + '/status').set('active');
};

window.deleteUser = function (userId) {
    if (confirm('هل أنت متأكد من حذف هذا المستخدم نهائياً؟')) {
        db.ref('locations/' + userId).remove();
    }
};
