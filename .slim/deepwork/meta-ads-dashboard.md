status: completed
slug: meta-ads-dashboard
author: user request
goal: Add campaign metrics visualization and cost analysis dashboard

---

## Pass 1 - Sketch: Basic Architecture
Goal: Working end-to-end flow with mocked data

### Lanes:
1. **Backend API** (server.js) - Add endpoints for campaign metrics
2. **Frontend Dashboard** (index.html) - Add metrics section
3. **Data Models** - Define campaign/ad/account structure
4. **CSS Styles** (styles.css) - Dashboard styling

### Interfaces:
- `GET /api/campaigns` - List campaigns
- `GET /api/campaigns/:id/metrics` - Get metrics for campaign
- `GET /api/accounts` - List accounts
- `GET /api/ads?campaign_id=X` - List ads for campaign

---

## Pass 2 - Structure: Real Data Flow
Goal: Integrate with Meta Ads API to fetch real data

### Key Changes:
- Add Meta Graph API client in backend
- Store credentials securely
- Add real-time metrics fetcher

---

## Pass 3 - Detail: Polish & Analysis
Goal: Cost analysis, optimization recommendations, responsive design

### Known Issues (ranked):
1. Need actual Meta App credentials for testing
2. Rate limiting from Meta API
3. Error handling for invalid/expired tokens