# ClearDose（GenHacks 2026）免費部署與 Devpost 交件 4 步驟指南

> **賽事頁面**：<https://genhacks-2026.devpost.com/>  
> **截止時間**：台灣時間 **2026/12/27（日）06:00**（12/26 17:00 ET）。  
> **獎金與資格**：**CAD \$500（第 1 名）／CAD \$200（第 2 名）真現金** ＋ 贊助點數（總獎池 CAD \$1,050+），全球 13+ 學生單人可打、台灣完全合格。  
> **為什麼這場好拿錢**：純靜態網頁（0 後端失敗風險、0 付費 API Key、0 流量需求），學生賽對手強度低，我們把實機圖表、藥理互動網與列印藥師卡做到專業級，評審 10 秒就看懂！

---

## 第 1 步：推上公開 GitHub Repo
1. 在 GitHub 建一個新的 **Public** Repo，例如 `cleardose-genhacks`。
2. 在 PowerShell 切到 `C:\Users\Ivan\Desktop\黑客松\genhacks-cleardose`：
   ```powershell
   git init
   git add .
   git commit -m "feat: ClearDose medication interaction & schedule safety studio"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/cleardose-genhacks.git
   git push -u origin main
   ```

---

## 第 2 步：一鍵免費上線（GitHub Pages 或 Render 靜態站，二選一）
- **方式 A（最快，30 秒）— GitHub Pages**：
  - 上線後若想用 GitHub Pages，只要點 Repo → **Settings → Pages**，或直接在 Render 部署更省事。
- **方式 B（最穩，1 鍵）— Render Free Static Site**：
  1. 登入 [Render](https://dashboard.render.com/) → **New +** → **Static Site**（或 **Blueprint** 直接讀 `render.yaml`）。
  2. 連結你的 `cleardose-genhacks` Repo，**Publish directory** 填 `public`。
  3. 建好後就會得到 `https://cleardose-genhacks.onrender.com`（永久免費、秒開不休眠）。

---

## 第 3 步：錄 2 分鐘 Demo 影片
- 照 [DEMO_VIDEO_SCRIPT.md](./DEMO_VIDEO_SCRIPT.md) 點選 3 個一鍵病人情境、試按加減劑量、查一次 openFDA，再按列印預覽（約 2 分 10 秒），上傳到 YouTube（設為「不公開 Unlisted」）或 Loom。

---

## 第 4 步：在 12/27 06:00 前到 Devpost 送出
1. 打開 <https://genhacks-2026.devpost.com/> 點 **Join Hackathon**（若帳號是學生身分即可參賽）。
2. 點 **Submit Project**：
   - 賽道選 **Healthcare & Environmental**
   - 貼上 **Live Demo 網址**、**GitHub Repo 網址**、**YouTube/Loom 影片網址**
   - 文案直接複製貼上 [DEVPOST_SUBMISSION_EN.md](./DEVPOST_SUBMISSION_EN.md)
   - 上傳 `docs/screenshots/` 裡的 3 張截圖當封面圖，按 **Submit** 完成！
