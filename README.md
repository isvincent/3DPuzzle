# 🧩 1-15 數字推盤・奇幻工坊廣場

一款以 **Three.js** 打造的 3D 互動「1-15 數字推盤」（4×4 十五格謎題）。
在充滿黃銅齒輪、鐘樓、蒸汽小火車與可愛小動物的奇幻廣場裡，把 1～15 依序排好！

- ✅ **RWD 響應式**：手機直式、手機橫式、平板、桌機都有專屬版面，3D 攝影機也會依螢幕比例自動取景
- ✅ **PWA**：可「安裝到主畫面」、第一次開啟後可 **離線遊玩**、有新版本會提示更新
- ✅ **純靜態網站**：不需建置工具，直接放上 GitHub Pages 即可

---

## 🎮 玩法

| 操作 | 說明 |
| --- | --- |
| 點擊方塊 | 與空格同一列或同一行的方塊都可點，會一次推動整排 |
| 方向鍵 / `W` `A` `S` `D` | 把空格旁的方塊推進空格 |
| 拖曳畫面 | 旋轉視角；滾輪或雙指縮放 |
| 🌄 回到全景 / 🎯 俯視解謎 | 切換預設視角（俯視較適合手機解題） |
| 🔀 重新洗牌 | 隨機打亂，**保證有解** |
| 💡 提示一步 | 以曼哈頓距離推薦下一步，方塊會發出金光 |
| 🌙 夜晚模式 | 路燈、窗戶、儀表板發光的夜景 |
| 🔊 音效 / 🎵 背景樂 | Tone.js 即時合成的木琴音效與八音盒音樂 |
| 點擊人物或小動物 | 爺爺、探險家、企鵝、無尾熊、柴犬、兔子會說話打氣 |

通關後會放煙火，並記錄 **最佳紀錄**（步數最少者優先，同步數比時間）。
音效開關、日夜模式與最佳紀錄會記在瀏覽器裡，下次開啟自動套用。

---

## 📁 專案結構

```
1-15-puzzle-pwa/
├── index.html              # 首頁（HTML 結構、PWA meta、import map）
├── manifest.webmanifest    # PWA 安裝資訊（名稱、圖示、顏色、顯示模式）
├── sw.js                   # Service Worker（離線快取與版本更新）
├── css/
│   └── style.css           # 介面樣式與 RWD 斷點（取代 Tailwind CDN）
├── js/
│   ├── app.js              # 3D 場景與遊戲邏輯（ES Module）
│   └── pwa.js              # SW 註冊、安裝按鈕、更新 / 離線提示、載入逾時處理
├── icons/
│   ├── favicon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable-512.png   # Android 自適應圖示（內容在安全區內）
│   └── apple-touch-icon.png    # iOS 主畫面圖示（180×180）
├── .nojekyll               # 告訴 GitHub Pages 不要用 Jekyll 處理
└── README.md
```

---

## 🚀 部署到 GitHub Pages

### 方法 A：網頁操作（不需要 Git 指令）

1. 在 GitHub 建立新的 **Public** 儲存庫，例如 `1-15-puzzle`。
2. 點 **Add file → Upload files**，把本資料夾 **裡面的所有檔案與資料夾** 拖進去（`index.html` 要在最上層）。
3. 按 **Commit changes**。
4. 進入 **Settings → Pages**，Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾選 `/ (root)`，按 **Save**。
5. 約 1～2 分鐘後即可開啟：`https://<你的帳號>.github.io/1-15-puzzle/`

> 💡 `.nojekyll` 是隱藏檔，網頁上傳時若看不到也沒關係，本專案沒有底線開頭的資料夾，少了它一樣能運作。

### 方法 B：Git 指令

```powershell
cd 1-15-puzzle-pwa
git init
git add .
git commit -m "1-15 數字推盤：RWD + PWA 版本"
git branch -M main
git remote add origin https://github.com/<你的帳號>/1-15-puzzle.git
git push -u origin main
```

推送後同樣到 **Settings → Pages** 開啟 GitHub Pages。

> 所有路徑都使用相對路徑（`./`），放在 `https://帳號.github.io/儲存庫名稱/` 這種子路徑下也能正常運作。

---

## 💻 本機測試

Service Worker 與 ES Module 需要透過 `http://` 開啟，**直接雙擊 `index.html` 無法使用 PWA 功能**。在專案資料夾執行任一指令：

```powershell
python -m http.server 8080
```

```powershell
npx serve .
```

再用瀏覽器開啟 <http://localhost:8080>。（`localhost` 被瀏覽器視為安全來源，可以測試安裝與離線。）

---

## 📲 安裝成 App

| 平台 | 方式 |
| --- | --- |
| Android Chrome / 電腦版 Chrome、Edge | 畫面下方會出現「📲 安裝 App」按鈕，或網址列右側的安裝圖示 |
| iPhone / iPad Safari | 點「分享」→「加入主畫面」 |

**離線遊玩**：第一次開啟時需要網路（下載 3D 引擎、音效引擎與字型），完成後 Service Worker 會把它們快取起來，之後沒有網路也能玩。

---

## 🔄 更新網站內容

修改任何檔案後，請把 `sw.js` 開頭的版本號加一：

```js
const VERSION = 'v1.0.1';
```

已安裝的使用者下次開啟時會看到「🆕 有新版本可以使用」，按「立即更新」即可。若沒有改版本號，舊快取會讓使用者晚一次才看到新內容。

---

## ⚙️ 這一版做了哪些優化

**效能**
- 移除 **Tailwind Play CDN**（執行期 JIT 編譯器，官方不建議用於正式網站），改為約 13 KB 的手寫 CSS
- Tone.js 改為 `defer` 延遲載入，不阻擋畫面；three.js 以 `modulepreload` 提早下載
- 鐵軌 64 根枕木改用 `InstancedMesh`，從 64 次繪製呼叫降為 1 次
- 樹木、花圃、雲朵、彩帶、頻譜燈條等改為共用幾何體與材質
- 火車煙霧改用固定 12 顆的 **物件池**，不再每 0.18 秒建立並銷毀材質
- LED 儀表螢幕只在內容改變時才重繪；鐘樓指針每秒更新一次
- 手機與低效能裝置自動降低陰影解析度（2048 → 1024）與像素比（上限 1.5）
- 使用 `renderer.setAnimationLoop`，分頁切到背景時自動暫停

**正確性**
- 修正音效引擎在連續點擊時可能 **重複初始化**（重複建立合成器與背景音樂序列）的問題
- 網路字型載入後重繪方塊數字與儀表文字，避免顯示成備援字型
- 雙指縮放結束時不再誤判為點擊方塊
- 補上 `roundRect` 舊瀏覽器相容寫法
- 3D 引擎無法載入（離線首次開啟、CDN 失敗）時顯示說明與「重新載入」按鈕，而不是一直轉圈

**RWD 與無障礙**
- 直式手機：上方資訊堆疊、控制列改為 4 欄大按鈕；橫式手機：單列精簡、按鈕只顯示圖示
- 支援 iPhone 瀏海與手勢列安全區（`viewport-fit=cover` + `env(safe-area-inset-*)`）
- 3D 攝影機依螢幕比例自動拉遠並調整視角，直式手機也能看到完整推盤；轉向時自動重新取景
- 移除 `user-scalable=no`，改以 `touch-action` 控制 3D 畫面手勢
- 切換按鈕加上 `aria-pressed`、通關視窗為 `role="dialog"`（可用 `Esc` 關閉、焦點自動移入）、對話泡泡以 `aria-live` 朗讀
- 觸控裝置不觸發 hover 浮起效果；支援「減少動態效果」系統設定

---

## 🧰 技術

- [three.js](https://threejs.org/) r160（unpkg CDN，透過 import map 載入）
- [Tone.js](https://tonejs.github.io/) 14.8.49（cdnjs CDN）
- Google Fonts：Noto Sans TC、Inter
- 原生 HTML / CSS / JavaScript，無建置步驟

所有 3D 模型、貼圖與音效皆由程式即時產生，沒有外部圖片或音檔。

---

## 📄 授權

本專案程式碼可自由用於教學與個人用途。three.js 與 Tone.js 皆為 MIT 授權。
