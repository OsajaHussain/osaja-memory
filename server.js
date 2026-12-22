const express = require("express");
const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

const app = express();
const FILE = path.join(__dirname, "scores.json");
const LEVELS = ["easy", "medium", "hard"];
let collection; // stays empty when MongoDB is not configured

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const readFile = () => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : []);

// Top 5 scores of one level
app.get("/api/scores", async (req, res) => {
  const level = LEVELS.includes(req.query.level) ? req.query.level : "easy";
  const rows = collection
    ? await collection.find({ level }).sort({ score: -1 }).limit(5).toArray()
    : readFile().filter(r => r.level === level).sort((a, b) => b.score - a.score).slice(0, 5);
  res.json(rows);
});

// Save one finished game
app.post("/api/scores", async (req, res) => {
  const { name, level, score, moves, seconds } = req.body || {};
  if (!LEVELS.includes(level) || ![score, moves, seconds].every(Number.isInteger)) {
    return res.status(400).json({ error: "Invalid data" });
  }
  const row = {
    name: String(name || "").trim().slice(0, 16) || "Player",
    level, score, moves, seconds, date: new Date()
  };
  if (collection) await collection.insertOne(row);
  else fs.writeFileSync(FILE, JSON.stringify([...readFile(), row], null, 2));
  res.status(201).json({ saved: true });
});

async function main() {
  if (process.env.MONGODB_URI) {
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    collection = client.db("osaja").collection("scores");
    console.log("Database: MongoDB");
  } else {
    console.log("Database: scores.json file");
  }
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log("OSAJA Memory: http://localhost:" + port));
}
main();
