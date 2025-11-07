// server/index.js
import express from "express";
import fs from "fs";
import fetch from "node-fetch";
import path from "path";
import cors from "cors";

const app = express();
const PORT = 3001;
const __dirname = path.resolve();

// 🧩 Middleware
app.use(cors());
app.use(express.json({ limit: "50mb" }));

// 🧩 Ensure images dir exists
const imagesDir = path.join(__dirname, "public/images");
if (!fs.existsSync(imagesDir)) {
  fs.mkdirSync(imagesDir, { recursive: true });
  console.log("📁 Created directory:", imagesDir);
}

// 🧩 API route to save generated image
app.post("/save-image", async (req, res) => {
  try {
    const { imageUrl } = req.body;

    if (!imageUrl) return res.status(400).json({ success: false, error: "Missing image URL" });

    const response = await fetch(imageUrl);
    const buffer = await response.arrayBuffer();
    const fileName = `image-${Date.now()}.png`;
    fs.writeFileSync(path.join(imagesDir, fileName), Buffer.from(buffer));

    res.json({ success: true, file: fileName });
    console.log("✅ Image saved:", fileName);
  } catch (err) {
    console.error("❌ Save error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
