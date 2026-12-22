/** تخزين إثباتات التحويل في R2 بدل Supabase Storage (حاوية خاصة). */
import { getFiles } from "./env";

export type StorageApi = {
  from(bucket: string): {
    upload(
      path: string,
      data: ArrayBuffer | Uint8Array,
      options?: { contentType?: string },
    ): Promise<{ error: { message: string } | null }>;
    remove(paths: string[]): Promise<{ error: { message: string } | null }>;
    createSignedUrl(path: string, expiresIn?: number): Promise<{ data: { signedUrl: string } | null; error: null }>;
  };
};

export const storage: StorageApi = {
  from(bucket) {
    const key = (path: string) => `${bucket}/${path}`;
    return {
      async upload(path, data, options) {
        try {
          const files = await getFiles();
          await files.put(key(path), data, {
            httpMetadata: { contentType: options?.contentType || "application/octet-stream" },
          });
          return { error: null };
        } catch (error) {
          return { error: { message: error instanceof Error ? error.message : String(error) } };
        }
      },
      async remove(paths) {
        try {
          const files = await getFiles();
          await Promise.all(paths.map((path) => files.delete(key(path))));
          return { error: null };
        } catch (error) {
          return { error: { message: error instanceof Error ? error.message : String(error) } };
        }
      },
      async createSignedUrl(path) {
        return { data: { signedUrl: `/api/proofs/${encodeURIComponent(String(path))}` }, error: null };
      },
    };
  },
};

export function proofKey(bucket: string, path: string): string {
  return `${bucket}/${path}`;
}
