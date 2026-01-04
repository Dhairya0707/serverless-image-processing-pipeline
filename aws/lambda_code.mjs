import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import sharp from "sharp";

const s3 = new S3Client({});

export const handler = async (event) => {
  const record = event.Records[0];
  const bucket = record.s3.bucket.name;
  const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, " "));

  if (!key.startsWith("uploads/original/")) return;

  const filename = key.split("/").pop();
  const thumbKey = `uploads/thumb/${filename}`;

  // Get original image
  const getCmd = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  const original = await s3.send(getCmd);

  // Convert stream → buffer
  const chunks = [];
  for await (const chunk of original.Body) {
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);

  // Resize image
  const thumbnail = await sharp(buffer).resize(150, 150).toBuffer();

  // Upload thumbnail
  const putCmd = new PutObjectCommand({
    Bucket: bucket,
    Key: thumbKey,
    Body: thumbnail,
    ContentType: original.ContentType,
  });

  await s3.send(putCmd);

  console.log("Thumbnail created:", thumbKey);
};
