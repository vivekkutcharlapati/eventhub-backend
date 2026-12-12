import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { drive, drive_v3 } from '@googleapis/drive';
import { GoogleAuth } from 'google-auth-library';
import { FileProvider } from 'src/core_document/EnumsDB';

// Models
export type StorageDeleteFile = {
  file_key: string;
  file_provider: FileProvider;
};
export type StorageDeleteResult = {
  total: number;
  succeeded: number;
  failed: number;
  errors: string[];
  failed_files: StorageDeleteFile[];
};
export type StorageUploadResult = StorageDeleteFile & { file_url: string };

@Injectable()
export class CoreStorageFileCustomService implements OnModuleDestroy {
  private s3?: S3Client;
  private google_drive?: drive_v3.Drive;

  // Provider Methods
  private get_s3(): S3Client {
    if (!this.s3) {
      if (!process.env.AWS_REGION) throw new Error('AWS_REGION is required.');
      const accessKeyId = process.env.AWS_ACCESS_KEY;
      const secretAccessKey = process.env.AWS_SECRET_KEY;
      if (!!accessKeyId !== !!secretAccessKey)
        throw new Error(
          'Both AWS_ACCESS_KEY and AWS_SECRET_KEY are required when using explicit credentials.',
        );
      this.s3 = new S3Client({
        region: process.env.AWS_REGION,
        ...(accessKeyId && secretAccessKey
          ? {
              credentials: {
                accessKeyId,
                secretAccessKey,
                ...(process.env.AWS_SESSION_TOKEN
                  ? { sessionToken: process.env.AWS_SESSION_TOKEN }
                  : {}),
              },
            }
          : {}),
      });
    }
    return this.s3;
  }

  private get_bucket(): string {
    const bucket = process.env.AWS_S3_BUCKET_NAME;
    if (!bucket) throw new Error('AWS_S3_BUCKET_NAME is required.');
    return bucket;
  }

  private get_google_drive(): drive_v3.Drive {
    if (!this.google_drive) {
      const client_email = process.env.GOOGLE_DRIVE_CLIENT_EMAIL;
      const private_key = process.env.GOOGLE_DRIVE_PRIVATE_KEY?.replace(
        /\\n/g,
        '\n',
      );
      if (!!client_email !== !!private_key)
        throw new Error(
          'Both GOOGLE_DRIVE_CLIENT_EMAIL and GOOGLE_DRIVE_PRIVATE_KEY are required when using explicit credentials.',
        );
      const auth = new GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/drive'],
        ...(client_email && private_key
          ? { credentials: { client_email, private_key } }
          : {}),
      });
      this.google_drive = drive({ version: 'v3', auth });
    }
    return this.google_drive;
  }

  private delete_result(total: number): StorageDeleteResult {
    return { total, succeeded: 0, failed: 0, errors: [], failed_files: [] };
  }

  private failed(
    result: StorageDeleteResult,
    file: StorageDeleteFile,
    message: string,
  ): void {
    result.failed++;
    result.failed_files.push(file);
    result.errors.push(`${file.file_provider}: ${file.file_key}: ${message}`);
  }

  private error_message(error: unknown): string {
    return error instanceof Error ? error.message : 'Storage operation failed.';
  }

  // Upload Methods
  async generate_s3_presigned_url(
    file_name: string,
    path: string,
    content_type: string,
  ): Promise<StorageUploadResult & { presigned_url: string }> {
    const name = file_name.trim().split(/[\\/]/).pop();
    if (!name || !content_type.trim())
      throw new Error('File name and content type are required.');
    const prefix = path.trim().replace(/^\/+|\/+$/g, '');
    const file_key = `${prefix ? prefix + '/' : ''}${randomUUID()}-${name}`;
    if (file_key.length > 300)
      throw new Error('File key must not exceed 300 characters.');
    const bucket = this.get_bucket();
    const presigned_url = await getSignedUrl(
      this.get_s3(),
      new PutObjectCommand({
        Bucket: bucket,
        Key: file_key,
        ContentType: content_type.trim(),
      }),
      { expiresIn: 3600 },
    );
    const base_url =
      process.env.AWS_S3_FILE_BASE_URL ||
      `https://${bucket}.s3.${process.env.AWS_REGION}.amazonaws.com`;
    const file_url = `${base_url.replace(/\/+$/g, '')}/${file_key.split('/').map(encodeURIComponent).join('/')}`;
    return {
      presigned_url,
      file_url,
      file_key,
      file_provider: FileProvider.S3,
    };
  }

  async upload_file_to_google_drive(
    file_name: string,
    folder_id: string,
    content_type: string,
    file_stream: Readable,
  ): Promise<StorageUploadResult> {
    if (!file_name.trim() || !folder_id.trim() || !content_type.trim())
      throw new Error(
        'File name, Google Drive folder ID and content type are required.',
      );
    const response = await this.get_google_drive().files.create({
      requestBody: { name: file_name.trim(), parents: [folder_id.trim()] },
      media: { mimeType: content_type.trim(), body: file_stream },
      fields: 'id,webViewLink',
      supportsAllDrives: true,
    });
    const file_key = response.data.id;
    if (!file_key) throw new Error('Google Drive did not return a file ID.');
    return {
      file_key,
      file_url:
        response.data.webViewLink ||
        `https://drive.google.com/file/d/${encodeURIComponent(file_key)}/view`,
      file_provider: FileProvider.GoogleDrive,
    };
  }

  // Delete Methods
  async delete_file(
    file_key: string,
    file_provider: FileProvider,
  ): Promise<StorageDeleteResult> {
    return this.delete_files([{ file_key, file_provider }]);
  }

  async delete_files(
    files: readonly StorageDeleteFile[],
  ): Promise<StorageDeleteResult> {
    const unique_files = new Map<string, StorageDeleteFile>();
    for (const file of files) {
      if (typeof file.file_key !== 'string' || !file.file_key.trim()) continue;
      unique_files.set(
        JSON.stringify([file.file_provider, file.file_key]),
        file,
      );
    }
    const result = this.delete_result(unique_files.size);
    const s3_keys: string[] = [];
    const drive_ids: string[] = [];
    for (const file of unique_files.values()) {
      if (file.file_provider === FileProvider.S3) s3_keys.push(file.file_key);
      else if (file.file_provider === FileProvider.GoogleDrive)
        drive_ids.push(file.file_key);
      else this.failed(result, file, 'Unsupported file provider.');
    }
    for (const response of [
      await this.delete_files_from_s3(s3_keys),
      await this.delete_files_from_google_drive(drive_ids),
    ]) {
      result.succeeded += response.succeeded;
      result.failed += response.failed;
      result.errors.push(...response.errors);
      result.failed_files.push(...response.failed_files);
    }
    return result;
  }

  async delete_files_from_s3(
    file_keys: readonly string[],
  ): Promise<StorageDeleteResult> {
    const keys = [
      ...new Set(
        file_keys.filter((key) => typeof key === 'string' && !!key.trim()),
      ),
    ];
    const result = this.delete_result(keys.length);
    for (let i = 0; i < keys.length; i += 1000) {
      const batch = keys.slice(i, i + 1000);
      try {
        const response = await this.get_s3().send(
          new DeleteObjectsCommand({
            Bucket: this.get_bucket(),
            Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
          }),
        );
        if (response.Errors?.some((error) => !error.Key))
          throw new Error('S3 returned a deletion error without a file key.');
        const errors = new Map(
          response.Errors?.map((error) => [
            error.Key!,
            error.Message || error.Code || 'Deletion failed.',
          ]) ?? [],
        );
        for (const key of batch) {
          const message = errors.get(key);
          if (message)
            this.failed(
              result,
              { file_key: key, file_provider: FileProvider.S3 },
              message,
            );
          else result.succeeded++;
        }
      } catch (error) {
        for (const key of batch)
          this.failed(
            result,
            { file_key: key, file_provider: FileProvider.S3 },
            this.error_message(error),
          );
      }
    }
    return result;
  }

  async delete_files_from_google_drive(
    file_ids: readonly string[],
  ): Promise<StorageDeleteResult> {
    const ids = [
      ...new Set(
        file_ids.filter((id) => typeof id === 'string' && !!id.trim()),
      ),
    ];
    const result = this.delete_result(ids.length);
    for (const file_id of ids) {
      try {
        await this.get_google_drive().files.delete({
          fileId: file_id,
          supportsAllDrives: true,
        });
        result.succeeded++;
      } catch (error) {
        this.failed(
          result,
          { file_key: file_id, file_provider: FileProvider.GoogleDrive },
          this.error_message(error),
        );
      }
    }
    return result;
  }

  onModuleDestroy(): void {
    this.s3?.destroy();
  }
}
