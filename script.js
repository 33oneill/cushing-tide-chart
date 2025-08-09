class TideApp {
    constructor() {
        this.stationId = '8418150'; // Portland, ME station (closest to Cushing)
        this.apiBase = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';
        this.tideData = [];
        this.hourlyData = [];
        this.countdownInterval = null;
        this.tideChart = null;
        
        this.init();
    }
    
    init() {
        this.updateCurrentTime();
        this.fetchTideData();
        this.setupEventListeners();
        
        // Update current time every second
        setInterval(() => this.updateCurrentTime(), 1000);
    }
    
    setupEventListeners() {
        document.getElementById('refresh-btn').addEventListener('click', () => {
            this.fetchTideData();
        });
    }
    
    updateCurrentTime() {
        const now = new Date();
        const timeString = now.toLocaleString('en-US', {
            timeZone: 'America/New_York',
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
        document.getElementById('current-time').textContent = timeString;
    }
    
    async fetchTideData() {
        const loading = document.getElementById('loading');
        const error = document.getElementById('error');
        
        loading.style.display = 'block';
        error.style.display = 'none';
        
        try {
            const today = new Date();
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            
            const beginDate = this.formatDate(today);
            const endDate = this.formatDate(tomorrow);
            
            // Fetch high/low tide data
            const hiloUrl = `${this.apiBase}?product=predictions&application=NOS.COOPS.TAC.WL&begin_date=${beginDate}&end_date=${endDate}&datum=MLLW&station=${this.stationId}&time_zone=lst_ldt&units=english&interval=hilo&format=json`;
            
            // Fetch hourly data for chart
            const hourlyUrl = `${this.apiBase}?product=predictions&application=NOS.COOPS.TAC.WL&begin_date=${beginDate}&end_date=${endDate}&datum=MLLW&station=${this.stationId}&time_zone=lst_ldt&units=english&interval=h&format=json`;
            
            const [hiloResponse, hourlyResponse] = await Promise.all([
                fetch(hiloUrl),
                fetch(hourlyUrl)
            ]);
            
            if (!hiloResponse.ok || !hourlyResponse.ok) {
                throw new Error(`HTTP error! status: ${hiloResponse.status || hourlyResponse.status}`);
            }
            
            const [hiloData, hourlyData] = await Promise.all([
                hiloResponse.json(),
                hourlyResponse.json()
            ]);
            
            if (hiloData.predictions && hiloData.predictions.length > 0) {
                this.tideData = hiloData.predictions;
                this.displayTideData();
                this.startCountdown();
            }
            
            if (hourlyData.predictions && hourlyData.predictions.length > 0) {
                this.hourlyData = hourlyData.predictions;
                this.createTideChart();
            }
            
        } catch (err) {
            console.error('Error fetching tide data:', err);
            error.style.display = 'block';
            error.textContent = `Error: ${err.message}`;
        } finally {
            loading.style.display = 'none';
        }
    }
    
    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}${month}${day}`;
    }
    
    displayTideData() {
        const todaysTides = document.getElementById('todays-tides');
        todaysTides.innerHTML = '';
        
        const now = new Date();
        const today = now.toDateString();
        
        this.tideData.forEach(tide => {
            const tideDate = new Date(tide.t);
            if (tideDate.toDateString() === today) {
                const tideElement = document.createElement('div');
                tideElement.className = 'tide-item';
                
                const timeString = tideDate.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit'
                });
                
                const type = tide.type === 'H' ? 'High' : 'Low';
                const height = parseFloat(tide.v).toFixed(1);
                
                tideElement.innerHTML = `
                    <span class="tide-time">${timeString}</span>
                    <span class="tide-type ${type.toLowerCase()}">${type} Tide</span>
                    <span class="tide-height">${height} ft</span>
                `;
                
                todaysTides.appendChild(tideElement);
            }
        });
    }
    
    getNextTide() {
        const now = new Date();
        
        for (let tide of this.tideData) {
            const tideTime = new Date(tide.t);
            if (tideTime > now) {
                return {
                    time: tideTime,
                    type: tide.type === 'H' ? 'High' : 'Low',
                    height: parseFloat(tide.v).toFixed(1)
                };
            }
        }
        return null;
    }
    
    startCountdown() {
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
        }
        
        this.updateNextTide();
        this.countdownInterval = setInterval(() => {
            this.updateNextTide();
        }, 1000);
    }
    
    updateNextTide() {
        const nextTide = this.getNextTide();
        
        if (!nextTide) {
            document.getElementById('next-tide-type').textContent = 'No more tides today';
            document.getElementById('next-tide-time').textContent = '';
            document.getElementById('countdown').textContent = '';
            return;
        }
        
        const now = new Date();
        const timeDiff = nextTide.time - now;
        
        if (timeDiff <= 0) {
            this.fetchTideData(); // Refresh data when tide time passes
            return;
        }
        
        const hours = Math.floor(timeDiff / (1000 * 60 * 60));
        const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);
        
        document.getElementById('next-tide-type').textContent = `${nextTide.type} Tide`;
        document.getElementById('next-tide-type').className = `tide-type ${nextTide.type.toLowerCase()}`;
        
        const timeString = nextTide.time.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
        document.getElementById('next-tide-time').textContent = `${timeString} (${nextTide.height} ft)`;
        
        let countdownText = '';
        if (hours > 0) {
            countdownText = `${hours}h ${minutes}m ${seconds}s`;
        } else if (minutes > 0) {
            countdownText = `${minutes}m ${seconds}s`;
        } else {
            countdownText = `${seconds}s`;
        }
        
        document.getElementById('countdown').textContent = countdownText;
    }
    
    createTideChart() {
        const ctx = document.getElementById('tideChart').getContext('2d');
        
        // Destroy existing chart if it exists
        if (this.tideChart) {
            this.tideChart.destroy();
        }
        
        // Filter today's hourly data
        const now = new Date();
        const today = now.toDateString();
        
        const todaysHourlyData = this.hourlyData.filter(point => {
            const pointDate = new Date(point.t);
            return pointDate.toDateString() === today;
        });
        
        // Prepare chart data
        const labels = todaysHourlyData.map(point => {
            const time = new Date(point.t);
            return time.toLocaleTimeString('en-US', { 
                hour: 'numeric', 
                hour12: true 
            });
        });
        
        const heights = todaysHourlyData.map(point => parseFloat(point.v));
        
        // Get high/low points for annotations
        const todaysHighLow = this.tideData.filter(tide => {
            const tideDate = new Date(tide.t);
            return tideDate.toDateString() === today;
        });
        
        this.tideChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Tide Height (ft)',
                    data: heights,
                    borderColor: '#4fc3f7',
                    backgroundColor: 'rgba(79, 195, 247, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    pointHoverBackgroundColor: '#4fc3f7',
                    pointHoverBorderColor: '#ffffff',
                    pointHoverBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#ffffff',
                        bodyColor: '#ffffff',
                        borderColor: '#4fc3f7',
                        borderWidth: 1,
                        displayColors: false,
                        callbacks: {
                            label: function(context) {
                                return `${context.parsed.y.toFixed(1)} ft`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)',
                            drawBorder: false
                        },
                        ticks: {
                            color: 'rgba(255, 255, 255, 0.7)',
                            maxTicksLimit: 8
                        }
                    },
                    y: {
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)',
                            drawBorder: false
                        },
                        ticks: {
                            color: 'rgba(255, 255, 255, 0.7)',
                            callback: function(value) {
                                return value.toFixed(1) + ' ft';
                            }
                        }
                    }
                },
                interaction: {
                    intersect: false,
                    mode: 'index'
                }
            }
        });
        
        // Add current time indicator
        this.addCurrentTimeIndicator();
    }
    
    addCurrentTimeIndicator() {
        if (!this.tideChart) return;
        
        const now = new Date();
        const currentHour = now.getHours();
        
        // Find the closest data point to current time
        let closestIndex = 0;
        this.hourlyData.forEach((point, index) => {
            const pointTime = new Date(point.t);
            if (Math.abs(pointTime.getHours() - currentHour) < 
                Math.abs(new Date(this.hourlyData[closestIndex].t).getHours() - currentHour)) {
                closestIndex = index;
            }
        });
        
        // Add a vertical line at current time (this would require additional Chart.js plugins)
        // For now, we'll highlight the current time point
        if (this.tideChart.data.datasets[0]) {
            this.tideChart.data.datasets[0].pointRadius = this.tideChart.data.labels.map((_, index) => 
                index === closestIndex ? 5 : 0
            );
            this.tideChart.data.datasets[0].pointBackgroundColor = this.tideChart.data.labels.map((_, index) => 
                index === closestIndex ? '#00e676' : '#4fc3f7'
            );
            this.tideChart.update('none');
        }
    }
}

// Initialize the app when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new TideApp();
});