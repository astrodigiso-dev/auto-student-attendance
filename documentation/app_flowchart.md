flowchart TD
    A[Admin Sign-In Page] --> B[Authenticate Credentials]
    B --> C{Valid Credentials?}
    C -->|Yes| D[Dashboard]
    C -->|No| E[Show Sign-In Error]
    D --> F[Select Date or Class for Report]
    F --> G[Fetch Attendance Data]
    G --> H[Render Attendance Report]
    J[Student Card Scan] --> K[POST Scan to API]
    K --> L[Validate Incoming ID]
    L --> M{Last Scan Status}
    M -->|No prior or last OUT| N[Mark Check-In]
    M -->|Last IN| O[Mark Check-Out]
    N --> P[Save IN Record to DB]
    O --> Q[Save OUT Record to DB]
    P --> H
    Q --> H