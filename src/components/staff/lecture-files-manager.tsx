"use client";

import { FormEvent, useRef, useState, useTransition } from "react";
import { Download, LoaderCircle, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { formatFileSize } from "@/lib/lms/lecture-files";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type LectureFileItem = {
  id: string;
  fileName: string;
  sizeBytes: number | null;
  createdAt: Date;
};

export function LectureFilesManager({
  files,
  uploadAction,
  deleteAction,
}: {
  files: LectureFileItem[];
  uploadAction: (formData: FormData) => Promise<void>;
  deleteAction: (fileId: string) => Promise<void>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, startUploadTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    startUploadTransition(async () => {
      try {
        await uploadAction(formData);
        form.reset();

        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }

        toast.success("Файл загружен");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Не удалось загрузить файл");
      }
    });
  }

  function handleDelete(fileId: string) {
    setDeletingId(fileId);

    startUploadTransition(async () => {
      try {
        await deleteAction(fileId);
        toast.success("Файл удален");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Не удалось удалить файл");
      } finally {
        setDeletingId(null);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Материалы лекции</CardTitle>
        <CardDescription>Преподаватели могут загружать файлы, а слушатели смогут скачивать их из лекции.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleUpload} className="flex flex-col gap-3 md:flex-row">
          <Input ref={fileInputRef} type="file" name="file" required className="md:max-w-sm" />
          <Button type="submit" disabled={isUploading}>
            {isUploading ? <LoaderCircle className="size-4 animate-spin" /> : <Upload className="size-4" />}
            Загрузить файл
          </Button>
        </form>

        {files.length ? (
          <div className="space-y-2">
            {files.map((file) => {
              const isDeleting = deletingId === file.id && isUploading;

              return (
                <div
                  key={file.id}
                  className="flex flex-col gap-3 rounded-lg border p-3 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <p className="font-medium">{file.fileName}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatFileSize(file.sizeBytes)} · {new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(new Date(file.createdAt))}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button asChild variant="outline" size="sm">
                      <a href={`/api/lecture-files/${file.id}`}>
                        <Download className="size-4" />
                        Скачать
                      </a>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={isDeleting}
                      onClick={() => handleDelete(file.id)}
                    >
                      {isDeleting ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                      Удалить
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Пока нет загруженных материалов.</p>
        )}
      </CardContent>
    </Card>
  );
}
