# Fixes Applied — NeuroScanAI

## 1. ✅ E11000 Duplicate Key Error (MongoDB)

**Problem:** `E11000 duplicate key error collection: test.users index: email_1 dup key: { email: "laiba2@gmail.com" }`

**Root cause:** The `register` and `login` endpoints called `User.create()` which throws if a document with the same email/uid already exists (e.g. on a re-login or double-click).

**Fix applied in:**
- `backend/controllers/authController.js` — replaced `User.create()` with `User.findOneAndUpdate({ uid }, ..., { upsert: true })`.  This is atomic: it inserts if the uid doesn't exist and silently returns the existing doc if it does.
- Added a `try/catch` on `error.code === 11000` as a final safety net.
- `backend/models/User.js` — added `trim: true` to the email field so `"laiba2@gmail.com "` and `"laiba2@gmail.com"` are treated as the same address. Added explicit `.index()` declarations.

> **One-time DB fix (run once):** If your MongoDB already has duplicate email entries from previous crashes, drop the `users` collection and let it re-seed:
> ```
> mongosh test --eval "db.users.drop()"
> ```

---

## 2. ✅ ML Model Not Loading

**Problem:** Model file is `ml-api/models/vit_alzheimer.pth` but the code defaulted to `alzheimer_vit.pth`.

**Fix applied in:**
- `ml-api/main.py` — changed default `MODEL_FILENAME` from `alzheimer_vit.pth` → `vit_alzheimer.pth`
- `ml-api/.env.example` — updated to show `MODEL_FILENAME=vit_alzheimer.pth`

**To activate:**
1. Place your model at `ml-api/models/vit_alzheimer.pth`
2. Copy `.env.example` to `.env`:  `cp ml-api/.env.example ml-api/.env`
3. Start the ML API — it will now find and load the model.

If your model uses a **custom PyTorch class** (not the standard HuggingFace ViT), also set `MODEL_TYPE=pytorch_custom` in `.env` and fill in your class in the `pytorch_custom` block of `main.py`.

---

## 3. ✅ Homepage Info Buttons

The `LandingPage.js` already contains fully interactive clickable buttons / cards:
- **CN, MCI, EMCI, LMCI** stage cards open a detailed modal with description, clinical bullets, and statistics.
- **Dataset cards** (4,000 / 3,200 / 400 / 400) open modals explaining the ADNI splits.
- **Hero stats** (97.3% / 4 Stages / ADNI) open modals with architecture details.

All modals are styled via `LandingPage.module.css` and require no extra configuration.
