# Settlers of FRC

משחק לוח מרובה משתתפים חינמי וקוד פתוח בהשראת Colonist.io, בנוי כ-**Discord Activity** (`@discord/embedded-app-sdk`) עם כל המודים פתוחים מראש, מנוע סאונד מובנה (Web Audio API), תמיכה בעברית/אנגלית (RTL/LTR), ושרת מולטיפלייר סמכותי.

## מודים פתוחים מראש (ללא תשלום)
- **Base Game (3–4 שחקנים)**
- **Expansion (5–6 שחקנים)** כולל Special Building Phase
- **Seafarers** (איים, משושי זהב, ספינות, פיראט וגילוי משושי ערפל)
- **Cities & Knights** (סחורות, שיפורי ערים, מטרופולין, אבירים ומסלול ברברים)
- **Custom / House Rules Lobby** (יעד נקודות, טיימר תור, קוביות מאוזנות/קלאסיות, Friendly Robber, סדר פתיחה)

## הרצה מהירה בפקודה אחת (Docker)

```bash
cp .env.example .env
docker compose up --build
```

השרת והקליינט רצים יחד על `http://localhost:3001` (כולל Health Check ב-`/health`).

לבדיקה מהירה מול Discord עם מנהרת HTTPS זמנית:

```bash
docker compose --profile tunnel up --build
```

## הרצת פיתוח מקומית (ללא Docker)

```bash
npm install
npm run dev
```

## מינימום צעדים ידניים לחיבור ל-Discord Developer Portal

1. פתחו אפליקציה חדשה ב-`https://discord.com/developers/applications`.
2. העתיקו את `Application ID` ו-`Client Secret` לקובץ `.env`:
   - `DISCORD_CLIENT_ID=...`
   - `DISCORD_CLIENT_SECRET=...`
   - `VITE_DISCORD_CLIENT_ID=...`
3. בלשונית **Activities → URL Mappings**: הוסיפו מיפוי מ-`/` אל כתובת ה-HTTPS הציבורית של השרת (למשל כתובת `trycloudflare.com` מהפרופיל `tunnel` או שרת הייצור שלכם).
4. בלשונית **OAuth2 → Redirects**: הוסיפו את כתובת הייצור (או `http://localhost:3001`).
5. בלשונית **Activities → Settings**: הפעילו **Enable Activities**.
