"use client";

import dynamic from "next/dynamic";

import "@uiw/react-md-editor/markdown-editor.css";

type EditorProps = {
  value: string;
  onChange: (value: string) => void;
  height?: number;
};

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), { ssr: false });

export function MarkdownEditor({ value, onChange, height = 320 }: EditorProps) {
  return (
    <div data-color-mode="light">
      <MDEditor
        value={value}
        onChange={(nextValue) => onChange(nextValue ?? "")}
        height={height}
        preview="live"
      />
    </div>
  );
}
