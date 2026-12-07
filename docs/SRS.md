# GuardianAI 360 Specifications
**Software Requirements Specification (SRS) and System Architecture**

## Legal & Ethical Safeguard / Non-Criminal Profiling Clause
GuardianAI 360 is solely designed for personal protection, real-time family safety monitoring, emergency assistance, and situational hazard prevention. It strictly DOES NOT perform criminal profiling, identify suspects, make legal assertions, or replace official emergency authorities.

---

## Tab 1: SRS Requirements

### Functional Requirements (FR)
- **FR-01: Role-Based Safety Engine**
  - Supports Parent, Child and Woman profiles, and the role is shown on the Dashboard, in SOS alerts and in the AI context. (Verified)
- **FR-02: Agentic AI Safety Companion**
  - Integrates Gemini 3.6 Flash to analyze situational contexts (time, battery, geofence, user inputs) and return real-time safety scores, risk mitigation steps, and emergency instructions. (Verified)
- **FR-03: SOS Emergency Engine**
  - SOS by press and hold (duration selectable 1, 3 or 5 seconds, default 3), instant one-tap dispatch, optional shake gesture, live location and battery in the alert, push alerts to linked guardians, and an SMS fallback that opens the phone SMS app where the user presses Send (automatic SMS/call triggers and volume shortcut are unavailable). (Verified)
- **FR-04: Priority Emergency Contacts Management**
  - Full Create, Read, Update, Delete functionality for trusted contacts with relationship labeling, priority ordering, and channel selection. (Verified)
- **FR-05: Dynamic Safe Zones & Circular Geofencing**
  - Define home, school, and work safe perimeters (100m - 1000m radius) with instant notification triggers on entry or exit. (Verified)
- **FR-06: Biometric Protection & Privacy Lock**
  - Optional local device lock that uses the phone fingerprint, face or screen PIN through the browser passkey feature, protecting Profile, Settings and Guardians, while SOS always stays available. (Verified)

### Non-Functional Requirements (NFR)
- **NFR-01: Ultra-Low Latency SOS**
  - Target panic alert dispatch latency under 1.5 seconds under standard cellular/5G/Wi-Fi connection.
- **NFR-02: Offline Emergency Cache**
  - Local persistence via IndexedDB ensuring offline emergency numbers and SOS triggers function without active internet.
- **NFR-03: Privacy & Zero Criminal Profiling**
  - Data is sent over HTTPS and stored in Google Firebase with zero third-party data tracking.

---

## Tab 2: System Architecture

**Multi-Tier System Architecture**
Event-driven real-time mobile and web architecture topology

1. **Presentation Layer (React Web UI)**
   - Tailwind CSS design system, React component architecture, React Context state management, SOS Panic Hold modal, Interactive Satellite Map Radar.
2. **Domain & Application Logic (Clean Architecture)**
   - UseCases: AssessSafetyScore, TriggerSOSPanic, ManageEmergencyContacts, GeofenceRadiusEvaluator, BiometricAuthVerifier.
3. **Infrastructure & Agentic AI Integration**
   - Server-side Express proxy with @google/genai (Gemini 3.6 Flash), Cloud Firestore schema, Firebase Auth, FCM Push Dispatch, Local Cache.

---

## Tab 3: Firestore Schema

**Cloud Firestore NoSQL Data Design Schema**
Structured database schema with security rules

- **/users/{userId}**
```json
{
  "id": "usr_g360_001",
  "name": "Sarah Ahmed",
  "email": "sarah.ahmed@example.com",
  "phone": "+92 300 1234567",
  "role": "Woman", // "Parent" | "Child" | "Woman"
  "pairingCode": "GA360-8921",
  "bloodType": "B+",
  "isBiometricsEnabled": true
}
```

- **/emergency_contacts/{contactId}**
```json
{
  "id": "cnt_01",
  "userId": "usr_g360_001",
  "name": "Tariq Ahmed",
  "phone": "+92 300 9876543",
  "relationship": "Parent",
  "priority": 1,
  "notifySMS": true
}
```

- **/safe_zones/{zoneId}**
```json
{
  "id": "sz_01",
  "userId": "usr_g360_001",
  "name": "Home Residence",
  "category": "Home",
  "lat": 24.8138,
  "lng": 67.0664,
  "radiusMeters": 250,
  "isActive": true
}
```

- **/safety_alerts/{alertId}**
```json
{
  "id": "alt_101",
  "userId": "usr_g360_001",
  "title": "SOS Panic Dispatched",
  "severity": "CRITICAL",
  "locationName": "Civil Lines",
  "timestamp": "2026-07-24T12:00:00Z"
}
```

---

## Tab 4: Clean Architecture

**Clean Architecture & Component Directory Hierarchy**
Production-ready codebase directory organization

```text
src/ (React & TypeScript Architecture)
├── components/
│   ├── ai/ (AIAgentsScreen.tsx, AIGuardianDrawer.tsx)
│   ├── auth/ (AuthScreen.tsx)
│   ├── common/ (BiometricModal.tsx, SOSModal.tsx, Tooltip.tsx)
│   ├── contacts/ (EmergencyContactsScreen.tsx)
│   ├── dashboard/ (DashboardScreen.tsx)
│   ├── emergency/ (EmergencyModeScreen.tsx, EmergencySosButton.tsx)
│   ├── profile/ (ProfileScreen.tsx)
│   ├── reports/ (IncidentReportGenerator.tsx)
│   ├── safezones/ (SafeZonesScreen.tsx)
│   └── settings/ (SettingsScreen.tsx)
├── context/ (AppState.tsx)
├── data/ (initialData.ts)
├── hooks/ (useNetworkStatus.ts)
├── i18n/ (en.json, ur.json, index.ts)
├── lib/ (firebase.ts)
├── types/ (index.ts)
└── utils/ (geo.ts, sms.ts, offlineQueue.ts)
```
