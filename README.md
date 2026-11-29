<p align="center"><img src="public/logo-full.png" alt="Overflow: Nonprofits helping nonprofits." width="560"></p>

<p align="center"><b>One photo, and your extra donations go to a nonprofit nearby that needs them.</b></p>

<p align="center">

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Netlify Functions](https://img.shields.io/badge/Netlify-Functions-00C7B7?logo=netlify&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-map-199900?logo=leaflet&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?logo=googlegemini&logoColor=white)

</p>

Built for the **Thanksgiving Thank You Hackathon**.

---

## The problem

After drives and holidays, nonprofits end up with way more of some things than they can use, like 300 coats or crates of canned corn. Meanwhile the shelter a few miles away is short on exactly that. The extra sits in storage or gets thrown out. After disasters, piles of donations nobody can use get so bad that relief workers call them the "second disaster."

The fix isn't more donations. It's getting the ones that already exist to the right place.

## What Overflow does

| Step | What happens |
|---|---|
| 📸 **Snap** | Staff take one photo of the extra donations. No spreadsheet, no typing out 300 items. |
| 🔍 **Understand** | Gemini lists every item with count, size, condition and expiry date, and flags anything unsafe or not donatable. |
| 🤝 **Match** | It reads other nonprofits' needs in plain words ("warm stuff for teens" means youth coats) and ranks them by fit, distance and urgency. |
| 🚚 **Route** | Perishables go first, and big piles are split so no one gets more than they can use. Each match comes with a reason. |
| 📊 **Count** | Every handoff adds to items reused and pounds kept out of the landfill, ready for grant reports. |

### Why this isn't just ChatGPT
ChatGPT can describe a photo. It can't see what **every other nonprofit in town needs right now**, split one donation across several of them, or keep track of offers and impact over time. Overflow is the shared network, and the AI is what makes posting to it take 10 seconds instead of an hour.

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser["🖥️ Browser (React + Vite)"]
        UI["App.jsx<br/>Give · Needs · Offers"]
        Resize["api.js<br/>resize photo to ≤1024px JPEG"]
        Store[("localStorage<br/>needs · offers · impact")]
        Map["OrgMap.jsx<br/>Leaflet + OpenStreetMap"]
    end

    subgraph Netlify["☁️ Netlify Functions (server)"]
        Scan["/api/scan"]
        Match["/api/match"]
        Tag["/api/tag"]
        Lib["lib/gemini.mjs<br/>holds API key · JSON schemas"]
    end

    Gemini["✨ Google Gemini API<br/>vision + structured JSON"]

    UI --> Resize --> Scan
    UI --> Match
    UI --> Tag
    UI <--> Store
    UI --> Map
    Scan --> Lib
    Match --> Lib
    Tag --> Lib
    Lib <--> Gemini
```

The Gemini key lives only in the Netlify Functions, so it never reaches the browser. Every Gemini call uses a **JSON response schema**, so the app always gets clean data back instead of free text it would have to parse.

## How a photo becomes matches

```mermaid
sequenceDiagram
    actor Staff as Shelter staff
    participant App as React app
    participant Scan as /api/scan
    participant Match as /api/match
    participant G as Gemini

    Staff->>App: Upload photo of extra donations
    App->>App: Shrink to JPEG, show scan animation
    App->>Scan: { image }
    Scan->>G: Photo + item schema
    G-->>Scan: items[] with qty, size, condition, expiry, flag
    Scan-->>App: Clean item list
    App->>App: Drop items flagged not_donatable
    App->>Match: { items, nearby orgs + their needs }
    Match->>G: Items + needs + routing rules
    G-->>Match: matches[] with score + reason
    Match-->>App: Validated, sorted matches
    App-->>Staff: Map + ranked matches with reasons
    Staff->>App: Offer to an org
    App->>App: Update impact totals
```

## Matching logic

```mermaid
flowchart TD
    A[Item from scan] --> B{Flag?}
    B -->|not_donatable| X[Skip · suggest recycling]
    B -->|safety_check| Y[Hold until a person checks it]
    B -->|perishable| P[Match first, closest org]
    B -->|none| C[Compare with every nearby need]
    P --> C
    C --> D[Score: fit + distance + urgency]
    D --> E{Pile bigger than one org can use?}
    E -->|yes| F[Split across top orgs]
    E -->|no| G[Give to best fit]
    F --> H[Write a one-line reason for each match]
    G --> H
```

## Data model

```mermaid
erDiagram
    NONPROFIT ||--o{ NEED : posts
    NONPROFIT ||--o{ SURPLUS_ITEM : has
    SURPLUS_ITEM }o--o{ MATCH : "placed in"
    NONPROFIT ||--o{ MATCH : receives

    NONPROFIT {
        string id
        string name
        string type
        float miles_away
    }
    NEED {
        string text "plain words"
        string categories "list, from /api/tag"
        bool urgent
    }
    SURPLUS_ITEM {
        string name
        int qty
        string category
        string meta "size, condition, expiry"
        string flag "none / perishable / not_donatable / safety_check"
        float lbs_each
    }
    MATCH {
        string give "what they get"
        int qty
        int score "0-100"
        string why "reason shown to staff"
    }
```

## API

| Endpoint | Input | Output |
|---|---|---|
| `POST /api/scan` | `{ image: { mimeType, data } }` | `{ label, items: [{ name, qty, unit, meta, category, lbsEach, flag, flagNote }] }` |
| `POST /api/match` | `{ items, orgs: [{ id, name, type, miles, needs }] }` | `{ matches: [{ orgId, give, qty, lbs, score, why }], leftover }` |
| `POST /api/tag` | `{ text }` | `{ categories, details, urgent }` |

The server also checks what Gemini sends back: unknown org IDs and duplicate matches get dropped, scores are clamped to 0–100, and categories must come from a fixed list.

---

## Run it locally

```bash
npm install
npm install -g netlify-cli      # one time
cp .env.example .env            # paste your Gemini key into .env
netlify dev                     # http://localhost:8888 with functions running
```

Get a free Gemini key at https://aistudio.google.com/apikey. The three sample photos use pre-made results, so the demo works even without a key. Uploaded photos use live AI.

## Sample photos

The three demo buttons use free Unsplash photos (links in `src/data.js`, credits in `public/samples/CREDITS.md`). They come with pre-made results so the demo always works. Upload your own photo to see the live Gemini scan.

## Deploy

1. Push this repo to GitHub.
2. In Netlify: **Add new site → Import from Git**. The build settings come from `netlify.toml`.
3. Add the environment variable `GEMINI_API_KEY`, then redeploy.

## Project structure

```
netlify/
  functions/scan.mjs    photo → item list
  functions/match.mjs   items + needs → matches
  functions/tag.mjs     need text → categories
  lib/gemini.mjs        shared Gemini helper + categories
src/
  App.jsx               Give surplus, Our needs, Incoming offers
  OrgMap.jsx            real street map of nearby nonprofits (Leaflet)
  data.js               sample orgs (Austin coordinates), needs and sample results
  api.js                API calls + photo resizing
  styles.css
```

## What's next

- Real accounts for each nonprofit and a shared database (Supabase or Firebase)
- Real distances from addresses, plus pickup scheduling
- Need predictions that warn a pantry before its shelves run low
- Impact reports exported as a PDF for grant applications

## Credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, tiles by [CARTO](https://carto.com/attributions)
- Sample photos by [Amanda Vick](https://unsplash.com/photos/zw_oaDbfzyE), [Nico Smit](https://unsplash.com/photos/MrQs5dCGyno) and [Šárka Hyková](https://unsplash.com/photos/TgVsbTe_-Bk) on Unsplash

*The nonprofits and needs in the demo are sample data placed around Austin, TX.*
