"use client";

import { ImagePlus, Loader2 } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { adminUpload } from "../api";
import { checkRatio, isUnderLimit, thumbnailSrc, type RatioCheck } from "./imageDropLogic";

type Value = { imageId: string; url: string };

type Props = {
  imageId: string;
  url: string;
  onChange: (next: Value) => void;
  token: string;
  onUnauthorized: () => void;
  label?: string;
};

const CHIP_OK = "rounded-full bg-mist px-2.5 py-0.5 text-xs font-bold text-midnight";
const CHIP_WARN = "rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800";
const INPUT = "w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-midnight";

export function ImageDrop({ imageId, url, onChange, token, onUnauthorized, label }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [bytes, setBytes] = useState<number | null>(null);
  const [ratio, setRatio] = useState<RatioCheck | null>(null);
  const src = thumbnailSrc(imageId, url);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (!isUnderLimit(file.size)) {
      setError("This image is over 5 MB. Please choose a smaller one.");
      return;
    }
    setUploading(true);
    setFileName(file.name);
    setBytes(file.size);
    setRatio(null);
    const result = await adminUpload(file, { token, onUnauthorized });
    setUploading(false);
    if (!result.ok) {
      setError(result.message || "The upload did not work. Please try again.");
      return;
    }
    onChange({ imageId: result.data.id, url: "" });
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void upload(event.dataTransfer.files[0]);
  }

  function remove() {
    setFileName("");
    setBytes(null);
    setRatio(null);
    setError("");
    onChange({ imageId: "", url: "" });
  }

  return (
    <div className="space-y-3">
      {label ? <p className="text-sm font-bold text-midnight">{label}</p> : null}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex items-stretch gap-4 rounded-2xl border-[1.5px] border-dashed p-4 transition-colors ${
          dragging ? "border-cyan bg-mist" : "border-line bg-cloud"
        }`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            onLoad={(event) => setRatio(checkRatio(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight))}
            className="h-28 w-24 flex-none rounded-xl bg-white object-cover"
          />
        ) : (
          <div className="flex h-20 w-24 flex-none items-center justify-center rounded-xl bg-white text-muted">
            {uploading ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden /> : <ImagePlus className="h-6 w-6" aria-hidden />}
          </div>
        )}
        <div className="grid min-w-0 flex-1 content-center gap-1.5">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
            className="w-fit text-left text-sm font-bold text-midnight underline-offset-2 hover:underline disabled:opacity-60"
          >
            {uploading ? "Uploading..." : src ? (fileName || "Image added") : "Drop an image here or click to choose"}
          </button>
          <p className="text-xs text-muted">
            {ratio ? `${ratio.ratio} · ` : ""}
            {src ? "Drop a new image or click to replace." : "PNG or JPG, up to 5 MB."}
          </p>
          {src && !uploading ? (
            <div className="flex flex-wrap gap-1.5">
              {ratio ? (
                <span className={ratio.ok ? CHIP_OK : CHIP_WARN}>{ratio.ok ? "Fits the screen" : ratio.label}</span>
              ) : null}
              {bytes !== null ? <span className={CHIP_OK}>Under 5 MB</span> : null}
            </div>
          ) : null}
          {src ? (
            <button type="button" onClick={remove} className="w-fit text-xs font-bold text-red-700 hover:underline">
              Remove
            </button>
          ) : null}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs font-bold text-red-700">
          {error}
        </p>
      ) : null}
      <label className="block space-y-1">
        <span className="text-xs text-muted">or paste an image URL</span>
        <input
          type="url"
          value={imageId ? "" : url}
          disabled={Boolean(imageId)}
          placeholder="https://"
          onChange={(event) => onChange({ imageId: "", url: event.target.value })}
          className={`${INPUT} disabled:opacity-50`}
        />
      </label>
    </div>
  );
}
