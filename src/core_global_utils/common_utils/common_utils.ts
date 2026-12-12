import { BadRequestException } from '@nestjs/common';
import { FileType } from 'src/core_document/EnumsDB';

import {
  simpleBR,
  type SBR,
} from 'src/core_global_utils/response_utils/response_utils';

const TYPES: Partial<Record<FileType, Record<string, string>>> = {
  Image: {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    avif: 'image/avif',
    svg: 'image/svg+xml',
  },
  Video: {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    avi: 'video/x-msvideo',
  },
  PDF: { pdf: 'application/pdf' },
  Excel: {
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xls: 'application/vnd.ms-excel',
  },
};
export const get_file_content_type = (
  file_name: string,
  file_type: FileType,
): string => {
  const extension = file_name.split('.').pop()?.toLowerCase() || '';
  const content_type = TYPES[file_type]?.[extension];
  if (!content_type)
    throw new BadRequestException(
      'File extension must match the selected file type.',
    );
  return content_type;
};

// UUID Methods
export const isValidUUID = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

// UUID Methods
export const validate_uuid = (
  value: unknown,
  label: string = 'ID',
): SBR | null => {
  const valid =
    typeof value === 'string' &&
    value.length === 36 &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );

  return valid ? null : simpleBR(false, `${label} must be a valid UUID.`);
};
