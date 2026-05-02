document.addEventListener('DOMContentLoaded', () => {
    // --- State & Setup ---
    let currentLat = null;
    let currentLon = null;
    let prayerTimes = {};
    
    // DOM Elements
    const timeDisplay = document.getElementById('digital-clock');
    const themeToggleBtn = document.getElementById('theme-toggle');
    const locateBtn = document.getElementById('locate-btn');
    const cityInput = document.getElementById('city-input');
    const searchBtn = document.getElementById('search-btn');
    const locationDisplay = document.getElementById('location-display');
    const weatherHero = document.getElementById('weather-hero');
    const weatherCityName = document.getElementById('weather-city-name');
    const countdownDisplay = document.getElementById('countdown');
    const nextPrayerNameDisplay = document.getElementById('next-prayer-name');
    
    // Prayer Elements
    const prayerSkeleton = document.getElementById('prayer-skeleton');
    const prayerListEl = document.getElementById('prayer-list');
    const prayerItems = {
        Fajr: document.getElementById('prayer-Fajr'),
        Dhuhr: document.getElementById('prayer-Dhuhr'),
        Asr: document.getElementById('prayer-Asr'),
        Maghrib: document.getElementById('prayer-Maghrib'),
        Isha: document.getElementById('prayer-Isha')
    };

    // Weather Elements
    const weatherSkeleton = document.getElementById('weather-skeleton');
    const weatherContent = document.getElementById('weather-content');
    const weatherIcon = document.getElementById('weather-icon');
    const weatherTemp = document.getElementById('weather-temp');
    const weatherDesc = document.getElementById('weather-desc');
    const weatherHumidity = document.getElementById('weather-humidity');
    const weatherDetails = document.getElementById('weather-details');
    const forecastContainer = document.getElementById('forecast-container');
    const forecastList = document.getElementById('forecast-list');

    // Init Theme
    initTheme();

    // Start Clock
    setInterval(updateClock, 1000);
    updateClock();

    // Auto refresh data every 15 minutes (900000 ms)
    setInterval(() => {
        if (currentLat && currentLon) {
            fetchData(currentLat, currentLon);
        }
    }, 900000);

    // Event Listeners
    themeToggleBtn.addEventListener('click', toggleTheme);
    locateBtn.addEventListener('click', requestLocation);
    
    searchBtn.addEventListener('click', () => {
        const query = cityInput.value.trim();
        if (query !== '') {
            searchLocation(query);
        }
    });

    cityInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const query = cityInput.value.trim();
            if (query !== '') {
                searchLocation(query);
            }
        }
    });

    // Initial Location Check
    const savedLocation = localStorage.getItem('userLocation');
    if (savedLocation) {
        try {
            const { lat, lon, name } = JSON.parse(savedLocation);
            currentLat = lat;
            currentLon = lon;
            locationDisplay.textContent = name || 'Lokasi Tersimpan';
            if (name) setWeatherBackground(name, lat, lon);
            fetchData(lat, lon);
        } catch (e) {
            requestLocation();
        }
    } else {
        requestLocation();
    }

    // --- Core Functions --- //

    function initTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        updateThemeIcon(savedTheme);
    }

    function toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeIcon(newTheme);
    }

    function updateThemeIcon(theme) {
        themeToggleBtn.innerHTML = theme === 'light' 
            ? '<i class="fa-solid fa-moon"></i>' 
            : '<i class="fa-solid fa-sun"></i>';
    }

    function updateClock() {
        const now = new Date();
        // Update Digital Clock
        timeDisplay.textContent = now.toLocaleTimeString('id-ID', { 
            hour12: false, 
            hour: '2-digit', 
            minute: '2-digit', 
            second: '2-digit' 
        });
        
        // Update Prayer Countdown
        if (Object.keys(prayerTimes).length > 0) {
            updateCountdown(now);
        }
    }

    function requestLocation() {
        locationDisplay.textContent = 'Mencari lokasi...';
        
        // Optional: Tampilkan skeleton saat mencari
        showSkeleton('prayer');
        showSkeleton('weather');

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const lat = position.coords.latitude;
                    const lon = position.coords.longitude;
                    currentLat = lat;
                    currentLon = lon;
                    
                    // Try to get city name via Nominatim (Free reverse geocoding)
                    try {
                        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
                        const data = await res.json();
                        const city = data.address.city || data.address.town || data.address.village || data.address.county || 'Lokasi Anda';
                        locationDisplay.textContent = city;
                        localStorage.setItem('userLocation', JSON.stringify({ lat, lon, name: city }));
                        setWeatherBackground(city, lat, lon);
                    } catch (e) {
                        locationDisplay.textContent = `Lat: ${lat.toFixed(2)}, Lon: ${lon.toFixed(2)}`;
                        localStorage.setItem('userLocation', JSON.stringify({ lat, lon, name: '' }));
                    }

                    fetchData(lat, lon);
                },
                (error) => {
                    console.warn(error);
                    locationDisplay.textContent = 'Gagal akses lokasi. Default: Jakarta.';
                    // Default to Jakarta if blocked or failed
                    currentLat = -6.2088;
                    currentLon = 106.8456;
                    setWeatherBackground('Jakarta', currentLat, currentLon);
                    fetchData(currentLat, currentLon);
                }
            );
        } else {
            locationDisplay.textContent = 'Geolocation tidak didukung browser.';
        }
    }

    async function searchLocation(query) {
        locationDisplay.textContent = 'Mencari lokasi...';
        showSkeleton('prayer');
        showSkeleton('weather');

        try {
            // Free geocoding using Nominatim (OpenStreetMap)
            const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`);
            const data = await res.json();

            if (data && data.length > 0) {
                const lat = parseFloat(data[0].lat);
                const lon = parseFloat(data[0].lon);
                currentLat = lat;
                currentLon = lon;
                
                // Use the first part of the display name (e.g. City Name)
                const displayName = data[0].display_name.split(',')[0];
                locationDisplay.textContent = displayName;
                
                localStorage.setItem('userLocation', JSON.stringify({ lat, lon, name: displayName }));
                setWeatherBackground(displayName, lat, lon);
                fetchData(lat, lon);
                cityInput.value = ''; // clear input
            } else {
                locationDisplay.textContent = 'Lokasi tidak ditemukan.';
                hideSkeleton('prayer');
                hideSkeleton('weather');
            }
        } catch (error) {
            console.error('Search error:', error);
            locationDisplay.textContent = 'Gagal mencari lokasi.';
            hideSkeleton('prayer');
            hideSkeleton('weather');
        }
    }

    async function setWeatherBackground(cityName, lat, lon) {
        if (weatherCityName) weatherCityName.textContent = cityName;

        try {
            let imageUrl = null;
            const unsplashKey = typeof CONFIG !== 'undefined' ? CONFIG.UNSPLASH_API_KEY : '';

            // 1. Unsplash API (Prioritas Utama jika Key tersedia)
            if (unsplashKey && unsplashKey.trim() !== '') {
                try {
                    const res = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(cityName + ' city')}&client_id=${unsplashKey}&per_page=1&orientation=landscape`);
                    const data = await res.json();
                    if (data.results && data.results.length > 0) {
                        imageUrl = data.results[0].urls.regular;
                    }
                } catch (e) { console.error('Unsplash API Error:', e); }
            }

            // 2. Coba Teleport API
            if (!imageUrl) {
                const slug = cityName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                try {
                    const teleportRes = await fetch(`https://api.teleport.org/api/urban_areas/slug:${slug}/images/`);
                    if (teleportRes.ok) {
                        const teleportData = await teleportRes.json();
                        if (teleportData.photos && teleportData.photos.length > 0) {
                            imageUrl = teleportData.photos[0].image.web;
                        }
                    }
                } catch (e) { /* Abaikan jika tidak ada di Teleport */ }
            }

            // 3. Jika gagal, gunakan Wikipedia GeoSearch berbasis Titik Koordinat
            if (!imageUrl && lat && lon) {
                try {
                    const wikiRes = await fetch(`https://id.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat}|${lon}&ggsradius=10000&ggslimit=10&prop=pageimages&piprop=original&format=json&origin=*`);
                    const wikiData = await wikiRes.json();
                    if (wikiData.query && wikiData.query.pages) {
                        const pages = Object.values(wikiData.query.pages);
                        const pageWithImg = pages.find(p => p.original && p.original.source);
                        if (pageWithImg) {
                            imageUrl = pageWithImg.original.source;
                        }
                    }
                } catch (e) { /* Abaikan */ }
            }

            // 4. Fallback Wikipedia English GeoSearch
            if (!imageUrl && lat && lon) {
                try {
                    const wikiResEn = await fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat}|${lon}&ggsradius=10000&ggslimit=10&prop=pageimages&piprop=original&format=json&origin=*`);
                    const wikiDataEn = await wikiResEn.json();
                    if (wikiDataEn.query && wikiDataEn.query.pages) {
                        const pages = Object.values(wikiDataEn.query.pages);
                        const pageWithImg = pages.find(p => p.original && p.original.source);
                        if (pageWithImg) {
                            imageUrl = pageWithImg.original.source;
                        }
                    }
                } catch (e) { /* Abaikan */ }
            }

            if (!imageUrl) {
                // Gambar fallback alam/landscape elegan
                imageUrl = `https://images.unsplash.com/photo-1444723121867-7a241cacace9?q=80&w=1600&auto=format&fit=crop`;
            }
            
            if (weatherHero) {
                weatherHero.style.backgroundImage = `url('${imageUrl}')`;
            }

        } catch (error) {
            console.error("Gambar kota gagal dimuat:", error);
            if (weatherHero) {
                weatherHero.style.backgroundImage = `url('https://images.unsplash.com/photo-1444723121867-7a241cacace9?q=80&w=1600&auto=format&fit=crop')`;
            }
        }
    }

    function fetchData(lat, lon) {
        fetchPrayerTimes(lat, lon);
        fetchWeather(lat, lon);
    }

    // --- API Calls --- //

    async function fetchPrayerTimes(lat, lon) {
        showSkeleton('prayer');
        try {
            const date = new Date();
            const timestamp = Math.floor(date.getTime() / 1000);
            
            // Method 11 is standard for general/MUIS, or Method 2 for ISNA
            const url = `https://api.aladhan.com/v1/timings/${timestamp}?latitude=${lat}&longitude=${lon}&method=11`;
            const response = await fetch(url);
            const data = await response.json();
            
            if (data.code === 200) {
                const timings = data.data.timings;
                
                // Store required prayers
                prayerTimes = {
                    Fajr: timings.Fajr,
                    Dhuhr: timings.Dhuhr,
                    Asr: timings.Asr,
                    Maghrib: timings.Maghrib,
                    Isha: timings.Isha
                };

                // Update UI
                for (const [key, time] of Object.entries(prayerTimes)) {
                    if (prayerItems[key]) {
                        prayerItems[key].querySelector('.prayer-time').textContent = time;
                    }
                }
                
                updateClock(); // Force countdown update immediately
                hideSkeleton('prayer');
            }
        } catch (error) {
            console.error('Error fetching prayer times:', error);
            countdownDisplay.textContent = '--:--:--';
            nextPrayerNameDisplay.textContent = 'Error koneksi';
            hideSkeleton('prayer');
        }
    }

    function updateCountdown(now) {
        let nextPrayer = null;
        let nextPrayerTimeDate = null;

        const currentMinutes = now.getHours() * 60 + now.getMinutes();

        const prayerNamesIndo = {
            Fajr: 'Subuh',
            Dhuhr: 'Dzuhur',
            Asr: 'Ashar',
            Maghrib: 'Maghrib',
            Isha: 'Isya'
        };

        // Reset active classes
        Object.values(prayerItems).forEach(el => el.classList.remove('active'));

        // Find the next prayer
        for (const [key, timeStr] of Object.entries(prayerTimes)) {
            const [hours, mins] = timeStr.split(':').map(Number);
            const prayerMinutes = hours * 60 + mins;

            if (prayerMinutes > currentMinutes) {
                nextPrayer = key;
                nextPrayerTimeDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, mins, 0);
                break;
            }
        }

        // If no next prayer today, it must be Fajr tomorrow
        if (!nextPrayer) {
            nextPrayer = 'Fajr';
            const [hours, mins] = prayerTimes['Fajr'].split(':').map(Number);
            nextPrayerTimeDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hours, mins, 0);
        }

        // Highlight next prayer in the list
        if (prayerItems[nextPrayer]) {
            prayerItems[nextPrayer].classList.add('active');
        }

        nextPrayerNameDisplay.textContent = prayerNamesIndo[nextPrayer];

        // Calculate time difference
        const diffMs = nextPrayerTimeDate - now;
        const diffHrs = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        const diffSecs = Math.floor((diffMs % (1000 * 60)) / 1000);

        // Render countdown format HH:MM:SS
        countdownDisplay.textContent = 
            `${String(diffHrs).padStart(2, '0')}:${String(diffMins).padStart(2, '0')}:${String(diffSecs).padStart(2, '0')}`;
        
        // Simple notification (alert) if exactly 00:00:00
        if (diffHrs === 0 && diffMins === 0 && diffSecs === 0) {
            alert(`Waktunya shalat ${prayerNamesIndo[nextPrayer]} telah tiba!`);
        }
    }

    async function fetchWeather(lat, lon) {
        showSkeleton('weather');
        
        const apiKey = typeof CONFIG !== 'undefined' ? CONFIG.OPENWEATHER_API_KEY : '';
        
        // Error handling for API Key
        if (!apiKey || apiKey === 'YOUR_OPENWEATHER_API_KEY_HERE') {
            weatherDesc.innerHTML = `<span style="color: var(--danger-color); font-size: 0.95rem;">API Key OpenWeather belum diatur.<br>Silakan isi config.js</span>`;
            weatherTemp.textContent = '--°C';
            weatherIcon.style.display = 'none';
            weatherDetails.style.display = 'none';
            forecastContainer.style.display = 'none';
            hideSkeleton('weather');
            return;
        }

        try {
            // Current Weather Fetch
            const currentUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric&lang=id`;
            const currentRes = await fetch(currentUrl);
            const currentData = await currentRes.json();

            if (currentRes.ok) {
                weatherTemp.textContent = `${Math.round(currentData.main.temp)}°C`;
                weatherDesc.textContent = currentData.weather[0].description;
                weatherHumidity.textContent = `${currentData.main.humidity}%`;
                
                weatherIcon.src = `https://openweathermap.org/img/wn/${currentData.weather[0].icon}@4x.png`;
                weatherIcon.style.display = 'inline-block';
                weatherDetails.style.display = 'flex';
            } else {
                weatherDesc.textContent = `Error: ${currentData.message}`;
            }

            // Forecast Fetch (3 Days)
            const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric&lang=id`;
            const forecastRes = await fetch(forecastUrl);
            const forecastData = await forecastRes.json();

            if (forecastRes.ok) {
                forecastContainer.style.display = 'block';
                forecastList.innerHTML = '';
                
                // Group by day to find reading at ~12:00
                const dailyData = {};
                forecastData.list.forEach(item => {
                    const date = item.dt_txt.split(' ')[0];
                    if (!dailyData[date] && item.dt_txt.includes('12:00:00')) {
                        dailyData[date] = item;
                    }
                });

                // Render at most 3 days
                let count = 0;
                for (const date in dailyData) {
                    if (count >= 3) break;
                    
                    const item = dailyData[date];
                    const dateObj = new Date(date);
                    const dayName = dateObj.toLocaleDateString('id-ID', { weekday: 'short' });
                    
                    const el = document.createElement('div');
                    el.className = 'forecast-item';
                    el.innerHTML = `
                        <span class="day">${dayName}</span>
                        <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}.png" alt="icon" loading="lazy">
                        <span class="temp">${Math.round(item.main.temp)}°</span>
                    `;
                    forecastList.appendChild(el);
                    count++;
                }
            }

            hideSkeleton('weather');
        } catch (error) {
            console.error('Error fetching weather:', error);
            weatherDesc.textContent = 'Gagal memuat data cuaca';
            weatherTemp.textContent = '--°C';
            hideSkeleton('weather');
        }
    }

    // --- Helpers --- //

    function showSkeleton(type) {
        if (type === 'prayer') {
            prayerSkeleton.style.display = 'block';
            prayerListEl.style.display = 'none';
        } else if (type === 'weather') {
            weatherSkeleton.style.display = 'block';
            weatherContent.style.display = 'none';
        }
    }

    function hideSkeleton(type) {
        if (type === 'prayer') {
            prayerSkeleton.style.display = 'none';
            prayerListEl.style.display = 'block';
        } else if (type === 'weather') {
            weatherSkeleton.style.display = 'none';
            weatherContent.style.display = 'block';
        }
    }
});
