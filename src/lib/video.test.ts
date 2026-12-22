import { describe, expect, it } from "vitest";
import { decodeVideoRef, driveEmbedUrl, encodeVideoRef, parseBunnyVideoId, parseDriveFileId, parseVideoSource } from "./video";

describe("parseBunnyVideoId", () => {
  it("passes a raw id through untouched", () => {
    expect(parseBunnyVideoId("abc-123-XYZ_456")).toBe("abc-123-XYZ_456");
    expect(parseBunnyVideoId("  d4f8e2a1-9b7c-4d5e-8f10-112233445566  ")).toBe("d4f8e2a1-9b7c-4d5e-8f10-112233445566");
  });

  it("extracts the id from CDN paths containing /videos/", () => {
    expect(parseBunnyVideoId("https://videojs.bunnycdn.com/iframe/xyz/videos/aaaa-bbbb-cccc")).toBe("aaaa-bbbb-cccc");
    expect(parseBunnyVideoId("https://example.com/videos/vid-001?token=secret")).toBe("vid-001");
  });

  it("extracts the id from /embed/ and /video/ paths", () => {
    expect(parseBunnyVideoId("https://iframe.delivery/embed/12345678")).toBe("12345678");
    expect(parseBunnyVideoId("https://player.example.com/video/vid-009")).toBe("vid-009");
  });

  it("extracts the id from playlist account paths", () => {
    expect(parseBunnyVideoId("https://videojs.bunnycdn.com/playlist/123456/video/vid-777")).toBe("vid-777");
  });

  it("extracts the id from query parameters", () => {
    expect(parseBunnyVideoId("https://iframe.delivery/player?videoId=vid-42&t=1")).toBe("vid-42");
    expect(parseBunnyVideoId("https://example.com/watch?videoGuid=vid-43")).toBe("vid-43");
    expect(parseBunnyVideoId("https://example.com/watch?guid=vid-44")).toBe("vid-44");
  });

  it("rejects inputs without a recognizable id (bunny only)", () => {
    expect(parseBunnyVideoId("")).toBeNull();
    expect(parseBunnyVideoId("   ")).toBeNull();
    expect(parseBunnyVideoId(null)).toBeNull();
    expect(parseBunnyVideoId(42)).toBeNull();
    expect(parseBunnyVideoId("https://example.com/page/about")).toBeNull();
    expect(parseBunnyVideoId("https://example.com/videos/short")).toBeNull(); // shorter than 6 chars
    expect(parseBunnyVideoId("not a url nor an id!")).toBeNull();
  });

  it("reads Google Drive links as Drive, not Bunny", () => {
    const id = "1ACnlXyZ-_abcDEFghiJKLmnopQRsTuVwX";
    expect(parseBunnyVideoId(`https://drive.google.com/file/d/${id}/view?usp=sharing`)).toBeNull();
    expect(parseDriveFileId(`https://drive.google.com/file/d/${id}/view?usp=sharing`)).toBe(id);
    expect(parseDriveFileId(`https://drive.google.com/file/d/${id}/preview`)).toBe(id);
    expect(parseDriveFileId(`https://drive.google.com/open?id=${id}`)).toBe(id);
    expect(parseDriveFileId(`https://drive.google.com/uc?id=${id}&export=download`)).toBe(id);
    expect(parseDriveFileId(`https://www.drive.google.com/file/d/${id}`)).toBe(id);
    expect(parseDriveFileId(`https://docs.google.com/document/d/${id}/edit`)).toBe(id);
  });

  it("ignores Drive-like links on other hosts", () => {
    expect(parseDriveFileId("https://example.com/file/d/1ACnlXyZ-_abcDEFghiJKLmnopQRsTuVwX/view")).toBeNull();
    expect(parseDriveFileId("https://drive.google.com/file/d/short/view")).toBeNull();
  });
});

describe("parseVideoSource", () => {
  it("recognizes Drive links and Bunny references", () => {
    const id = "1ACnlXyZ-_abcDEFghiJKLmnopQRsTuVwX";
    expect(parseVideoSource(`https://drive.google.com/file/d/${id}/view`)).toEqual({ provider: "drive", id });
    expect(parseVideoSource("abc-123-XYZ_456")).toEqual({ provider: "bunny", id: "abc-123-XYZ_456" });
    expect(parseVideoSource(`https://iframe.mediadelivery.net/embed/123/${id}`)).toEqual({ provider: "bunny", id });
    expect(parseVideoSource("https://drive.google.com/file/d/short/view")).toBeNull();
    expect(parseVideoSource("not a url nor an id!")).toBeNull();
  });
});

describe("decodeVideoRef", () => {
  it("round-trips both providers", () => {
    const id = "1ACnlXyZ-_abcDEFghiJKLmnopQRsTuVwX";
    expect(decodeVideoRef(encodeVideoRef({ provider: "drive", id }))).toEqual({ provider: "drive", id });
    expect(decodeVideoRef(encodeVideoRef({ provider: "bunny", id: "vid-001" }))).toEqual({ provider: "bunny", id: "vid-001" });
    expect(decodeVideoRef("legacy-bunny-id")).toEqual({ provider: "bunny", id: "legacy-bunny-id" });
    expect(decodeVideoRef("drive:short")).toBeNull();
    expect(decodeVideoRef(null)).toBeNull();
  });

  it("round-trips an uploaded file reference", () => {
    const id = "lesson-videos/lesson-1/ar-1234.mp4";
    expect(parseVideoSource(`file:${id}`)).toEqual({ provider: "file", id });
    expect(decodeVideoRef(encodeVideoRef({ provider: "file", id }))).toEqual({ provider: "file", id });
    expect(decodeVideoRef("file:../secret.mp4")).toBeNull();
  });

  it("builds a Drive preview embed URL", () => {
    expect(driveEmbedUrl("1ACnlXyZ-_abcDEFghiJKLmnopQRsTuVwX")).toBe("https://drive.google.com/file/d/1ACnlXyZ-_abcDEFghiJKLmnopQRsTuVwX/preview");
  });
});
