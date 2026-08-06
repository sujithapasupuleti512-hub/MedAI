# MediAI — AI Healthcare Assistant

MediAI is an AI-powered healthcare web application that helps users track health metrics, chat with an AI medical assistant, check symptoms, manage medicine reminders, and book appointments.

## Features

- **AI Health Chat** — Real-time health Q&A powered by Google Gemini
- **Symptom Checker** — AI-generated symptom analysis with medical disclaimers
- **Health Dashboard** — BMI, water, sleep tracking with Chart.js visualizations
- **Medicine Reminder** — Schedule medicines with browser notifications
- **Appointment Booking** — Book and manage doctor appointments
- **User Authentication** — Signup, login, profile management (localStorage)
- **Profile Page** — Edit personal health information

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Node.js, Express |
| AI | Google Gemini API |
| Charts | Chart.js |
| Storage | localStorage / sessionStorage |

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example env file and add your Gemini API key:

```bash
cp .env.example .env
```

Edit `.env`:

```
GEMINI_API_KEY=your_google_gemini_api_key_here
PORT=8080
```

Get a free API key at [Google AI Studio](https://aistudio.google.com/apikey).

### 3. Start the server

```bash
npm start
```

Open [http://localhost:8080](http://localhost:8080) in your browser.

## Project Structure

```
MedAI/
├── server/index.js       # Express server + Gemini API proxy
├── js/
│   ├── auth.js           # Authentication
│   ├── api.js            # AI API client
│   ├── chat.js           # AI chat
│   ├── symptoms.js       # Symptom checker
│   ├── medicines.js      # Medicine reminders
│   ├── appointments.js   # Appointment booking
│   ├── charts.js         # Dashboard charts
│   └── script.js         # Health trackers
├── css/                  # Stylesheets
├── index.html            # Landing page
├── dashboard.html        # Health dashboard
├── chat.html             # AI chat
├── symptoms.html         # Symptom checker
├── medicines.html        # Medicine reminders
├── appointments.html     # Appointments
├── profile.html          # User profile
├── login.html            # Login
└── signup.html           # Signup
```

## Usage

1. Visit the landing page and click **Get Started**
2. Create an account and log in
3. Use the dashboard to track health metrics
4. Chat with the AI assistant or use the Symptom Checker
5. Set medicine reminders and book appointments

## Important Disclaimer

MediAI provides **general health information only**. It is not a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare provider for medical concerns.

## License

© 2026 MediAI. All Rights Reserved.
