# SignBridge

### AI-Powered Accessible Communication Assistant

SignBridge is a web application designed to support communication between deaf and hard-of-hearing individuals and hearing people through real-time speech-to-text transcription and AI-powered conversation insights.

## Features

- Real-time speech-to-text transcription
- English and Arabic language support
- AI-powered conversation summarization
- Key points extraction
- Manual transcript entry and editing
- Adjustable transcript font size
- Light and dark modes
- Full-screen transcription
- Copy and download transcripts
- Editable AI-generated insights
- Responsive dashboard
- Keyboard navigation and accessibility controls
- Explicit consent before AI processing
- Request cancellation and timeout handling
- API rate limiting and input validation

## Technology Stack

| Technology         | Purpose                         |
| ------------------ | ------------------------------- |
| HTML5              | Application structure           |
| CSS3               | Responsive user interface       |
| Vanilla JavaScript | Frontend functionality          |
| Web Speech API     | Speech recognition              |
| Node.js            | Backend runtime                 |
| Express.js         | API server                      |
| Google Gemini API  | AI summarization and key points |
| Helmet             | HTTP security headers           |
| Express Rate Limit | API request limiting            |
| dotenv             | Environment variable management |
| Git & GitHub       | Version control                 |

## System Architecture

```mermaid
flowchart TD
    A[Microphone] --> B[Web Speech API]
    B --> C[Live Transcript]
    C --> D[User Consent]
    D --> E[Express Backend]
    E --> F[Google Gemini API]
    F --> G[Summary and Key Points]
    G --> H[SignBridge Dashboard]
```

## Getting Started

### Prerequisites

- Node.js 22 or later
- npm
- Git
- Google Chrome recommended
- Gemini API key

### Installation

Clone the repository:

```bash
git clone https://github.com/nourhansamir48/SignBridge.git
cd SignBridge
```

Install dependencies:

```bash
npm ci
```

Create a `.env` file using `.env.example` as a template:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.1-flash-lite
PORT=3000
```

Start the application:

```bash
npm start
```

Open:

http://localhost:3000

## Project Structure

```text
SignBridge/
├── index.html
├── style.css
├── script.js
├── server.js
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
├── test/
│   └── server.test.js
└── README.md
```

## Testing

Run the automated backend tests:

```bash
npm test
```

Check dependencies for known security vulnerabilities:

```bash
npm audit
```

The automated tests cover API validation, consent requirements, rate limiting, request timeouts, security headers, concurrent requests and error handling using simulated AI responses.

## Security and Privacy

- API keys are stored on the backend.
- Environment files are excluded from version control.
- AI processing requires explicit user consent.
- API requests are validated and rate limited.
- Transcripts are not intentionally stored in a database.
- Security headers help reduce common web vulnerabilities.
- AI requests are subject to timeout and cancellation handling.

## Limitations

- Speech recognition depends on browser compatibility and microphone quality.
- Speech recognition and AI processing may require an internet connection.
- AI-generated summaries may contain errors and should be reviewed.
- External speech recognition and AI services may process user data.
- SignBridge currently provides speech-to-text communication, not sign-language recognition or translation.
- The current backend configuration is intended for local development.

## Roadmap

- [x] Real-time speech recognition
- [x] English and Arabic support
- [x] Accessible transcript controls
- [x] Professional dashboard
- [x] AI conversation summarization
- [x] Key points extraction
- [x] Backend security improvements
- [x] Automated backend tests
- [ ] Public deployment
- [ ] Expanded accessibility testing
- [ ] Additional communication features

## Author

Nourhan Samir

GitHub: https://github.com/nourhansamir48

---

**SignBridge — Making communication more accessible.**
