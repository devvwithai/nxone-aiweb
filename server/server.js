import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import fetch from "node-fetch";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("images"));

const __dirname = path.resolve();
const IMAGE_DIR = path.join(__dirname, "images");

// 🧩 Ensure folder exists
if (!fs.existsSync(IMAGE_DIR)) fs.mkdirSync(IMAGE_DIR);

// 🖼️ API endpoint to save image
app.post("/save-image", async (req, res) => {
  try {
    const { imageUrl } = req.body;
    if (!imageUrl) return res.status(400).json({ success: false, error: "Missing image URL" });

    const response = await fetch(imageUrl);
    const buffer = await response.arrayBuffer();
    const filename = `image_${Date.now()}.png`;
    const filepath = path.join(IMAGE_DIR, filename);

    fs.writeFileSync(filepath, Buffer.from(buffer));
    return res.json({ success: true, file: filename });
  } catch (err) {
    console.error("❌ Error saving image:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ✅ Default route
app.get("/", (req, res) => {
  res.send("✅ Nxone AI Backend running successfully!");
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
