class TideApp {
    constructor() {
        this.stationId = '8418150'; // Portland, ME station (closest to Cushing)
        this.apiBase = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';
        this.tideData = [];
        this.countdownInterval = null;
        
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
            
            const url = `${this.apiBase}?product=predictions&application=NOS.COOPS.TAC.WL&begin_date=${beginDate}&end_date=${endDate}&datum=MLLW&station=${this.stationId}&time_zone=lst_ldt&units=english&interval=hilo&format=json`;
            
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.predictions && data.predictions.length > 0) {
                this.tideData = data.predictions;
                this.displayTideData();
                this.startCountdown();
            } else {
                throw new Error('No tide data available');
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
}

// Initialize the app when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new TideApp();
});