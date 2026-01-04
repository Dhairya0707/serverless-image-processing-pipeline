require("dotenv").config({
  quiet: true,
});
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const client = require("../aws/client");
const { PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
const { S3Client } = require("@aws-sdk/client-s3");

const client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const app = express();
app.use(cors());

app.get("/", (req, res) => {
  res.send("S3 upload server running");
});

app.listen(process.env.PORT, () => {
  console.log("Server running on port", process.env.PORT);
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const file = req.file;
    const fileKey = `uploads/original/${Date.now()}-${file.originalname}`;

    const command = new PutObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: fileKey,
      Body: file.buffer,
      ContentType: file.mimetype,
    });

    await client.send(command);

    res.json({
      message: "Upload successful",
      key: fileKey,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Upload failed" });
  }
});

// 1767461616761-Screenshot_20260102_194809_Google.jpg
app.get("/geturl", async (req, res) => {
  try {
    const { key } = req.query;
    const path1 = "uploads/original/" + key;
    const path2 = "uploads/thumb/" + key;

    if (!key) {
      return res.status(400).json({ error: "Image key is required" });
    }

    const command1 = new GetObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: path1,
    });
    const command2 = new GetObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: path2,
    });

    const signedUrl1 = await getSignedUrl(client, command1, {
      expiresIn: 60 * 60, // 1 hour
    });
    const signedUrl2 = await getSignedUrl(client, command2, {
      expiresIn: 60 * 60, // 1 hour
    });
    res.json({
      url1: signedUrl1,
      url2: signedUrl2,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to generate signed URL" });
  }
});
