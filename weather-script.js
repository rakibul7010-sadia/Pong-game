// Weather Dashboard Application

const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const locationBtn = document.getElementById('locationBtn');
const weatherContainer = document.getElementById('weatherContainer');
const emptyState = document.getElementById('emptyState');
const errorMessage = document.getElementById('errorMessage');
const loadingSpinner = document.getElementById('loadingSpinner');

// OpenWeatherMap API (Free API)
const API_KEY = '8d5cdb2cf891ceec3d6e0e8d4f9c5f8e'; // Free tier API key
const API_URL = 'https://api.openweathermap.org/data/2.5';

let tempChart = null;

// Event Listeners
searchBtn.addEventListener('click', () => searchCity(cityInput.value));
cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') searchCity(cityInput.value);
});
locationBtn.addEventListener('click', useCurrentLocation);

// Search for a city
function searchCity(city) {
    if (city.trim() === '') {
        showError('Please enter a city name!');
        return;
    }
    fetchWeatherData(city);
}

// Use geolocation
function useCurrentLocation() {
    if (navigator.geolocation) {
        showLoading(true);
        navigator.geolocation.getCurrentPosition(
            position => {
                const { latitude, longitude } = position.coords;
                fetchWeatherByCoordinates(latitude, longitude);
            },
            error => {
                showError('Unable to get location. Please enable location services.');
                showLoading(false);
            }
        );
    } else {
        showError('Geolocation is not supported by your browser.');
    }
}

// Fetch weather data by city name
function fetchWeatherData(city) {
    showLoading(true);
    clearError();

    // Current weather
    fetch(`${API_URL}/weather?q=${city}&units=metric&appid=${API_KEY}`)
        .then(response => {
            if (!response.ok) throw new Error('City not found');
            return response.json();
        })
        .then(data => {
            // 5-day forecast
            return fetch(`${API_URL}/forecast?lat=${data.coord.lat}&lon=${data.coord.lon}&units=metric&appid=${API_KEY}`)
                .then(response => response.json())
                .then(forecastData => ({
                    current: data,
                    forecast: forecastData
                }));
        })
        .then(data => {
            displayWeather(data.current);
            displayForecast(data.forecast.list);
            showLoading(false);
        })
        .catch(error => {
            showError(error.message || 'Failed to fetch weather data');
            showLoading(false);
        });
}

// Fetch weather by coordinates
function fetchWeatherByCoordinates(latitude, longitude) {
    clearError();

    // Current weather
    fetch(`${API_URL}/weather?lat=${latitude}&lon=${longitude}&units=metric&appid=${API_KEY}`)
        .then(response => {
            if (!response.ok) throw new Error('Failed to fetch weather');
            return response.json();
        })
        .then(data => {
            // 5-day forecast
            return fetch(`${API_URL}/forecast?lat=${latitude}&lon=${longitude}&units=metric&appid=${API_KEY}`)
                .then(response => response.json())
                .then(forecastData => ({
                    current: data,
                    forecast: forecastData
                }));
        })
        .then(data => {
            displayWeather(data.current);
            displayForecast(data.forecast.list);
            cityInput.value = data.current.name;
            showLoading(false);
        })
        .catch(error => {
            showError(error.message || 'Failed to fetch weather data');
            showLoading(false);
        });
}

// Display current weather
function displayWeather(data) {
    if (!data) return;

    document.getElementById('cityName').textContent = `${data.name}, ${data.sys.country}`;
    document.getElementById('weatherDesc').textContent = 
        data.weather[0].main + ' - ' + data.weather[0].description;
    document.getElementById('temperature').textContent = Math.round(data.main.temp) + '°C';
    document.getElementById('feelsLike').textContent = Math.round(data.main.feels_like) + '°C';
    document.getElementById('humidity').textContent = data.main.humidity + '%';
    document.getElementById('windSpeed').textContent = data.wind.speed + ' m/s';
    document.getElementById('pressure').textContent = data.main.pressure + ' hPa';
    document.getElementById('visibility').textContent = (data.visibility / 1000).toFixed(1) + ' km';
    document.getElementById('clouds').textContent = data.clouds.all + '%';
    document.getElementById('lastUpdate').textContent = 
        'Last updated: ' + new Date().toLocaleTimeString();

    // Weather icon
    const iconUrl = `https://openweathermap.org/img/wn/${data.weather[0].icon}@4x.png`;
    document.getElementById('weatherIcon').src = iconUrl;

    // Show/hide containers
    weatherContainer.classList.add('show');
    emptyState.classList.remove('show');
}

// Display 5-day forecast
function displayForecast(forecastList) {
    const forecastContainer = document.getElementById('forecastContainer');
    forecastContainer.innerHTML = '';

    // Get one forecast per day (every 8 items = 24 hours in 3-hour intervals)
    const dailyForecasts = [];
    const seenDates = new Set();

    forecastList.forEach(item => {
        const date = new Date(item.dt * 1000).toLocaleDateString('en-US', { 
            weekday: 'short', 
            month: 'short', 
            day: 'numeric' 
        });

        if (!seenDates.has(date) && dailyForecasts.length < 5) {
            seenDates.add(date);
            dailyForecasts.push(item);
        }
    });

    dailyForecasts.forEach(item => {
        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <div class="forecast-date">
                ${new Date(item.dt * 1000).toLocaleDateString('en-US', { 
                    weekday: 'short', 
                    month: 'short', 
                    day: 'numeric' 
                })}
            </div>
            <img src="https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png" 
                 alt="${item.weather[0].main}" 
                 class="forecast-icon">
            <div class="forecast-temp">${Math.round(item.main.temp)}°C</div>
            <div class="forecast-desc">${item.weather[0].main}</div>
            <div class="forecast-wind">💨 ${item.wind.speed} m/s</div>
        `;
        forecastContainer.appendChild(card);
    });

    // Draw temperature chart
    drawTemperatureChart(dailyForecasts);
}

// Draw temperature chart using Chart.js
function drawTemperatureChart(forecastList) {
    const ctx = document.getElementById('tempChart').getContext('2d');
    
    const labels = forecastList.map(item => 
        new Date(item.dt * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    );
    const tempData = forecastList.map(item => Math.round(item.main.temp));
    const feelsLikeData = forecastList.map(item => Math.round(item.main.feels_like));

    if (tempChart) {
        tempChart.destroy();
    }

    tempChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Actual Temperature',
                    data: tempData,
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointRadius: 5,
                    pointBackgroundColor: '#667eea',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2
                },
                {
                    label: 'Feels Like',
                    data: feelsLikeData,
                    borderColor: '#764ba2',
                    backgroundColor: 'rgba(118, 75, 162, 0.1)',
                    tension: 0.4,
                    fill: true,
                    pointRadius: 5,
                    pointBackgroundColor: '#764ba2',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    labels: {
                        color: '#333',
                        font: {
                            size: 12
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    ticks: {
                        color: '#666',
                        callback: function(value) {
                            return value + '°C';
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)'
                    }
                },
                x: {
                    ticks: {
                        color: '#666'
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                }
            }
        }
    });
}

// Show error message
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');
    weatherContainer.classList.remove('show');
    emptyState.classList.add('show');
}

// Clear error message
function clearError() {
    errorMessage.classList.remove('show');
}

// Show/hide loading spinner
function showLoading(show) {
    if (show) {
        loadingSpinner.classList.add('show');
        weatherContainer.classList.remove('show');
        emptyState.classList.remove('show');
    } else {
        loadingSpinner.classList.remove('show');
    }
}

// Initialize
window.addEventListener('load', () => {
    emptyState.classList.add('show');
});
