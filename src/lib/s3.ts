import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const s3Client = new S3Client({
    region: process.env.AWS_REGION!,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME!;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = [
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
];

export type FileCategory = 'photographs' | 'marksheets' | 'certificates' | 'counselling' | 'projects';

/**
 * Generate a presigned PUT URL for client-side file upload
 */
export async function generateUploadUrl(
    studentId: string,
    category: FileCategory,
    fileName: string,
    contentType: string
): Promise<{ uploadUrl: string; objectUrl: string }> {
    if (!ALLOWED_TYPES.includes(contentType)) {
        throw new Error(`File type ${contentType} not allowed. Allowed: ${ALLOWED_TYPES.join(', ')}`);
    }

    const key = `mentorhub/${studentId}/${category}/${Date.now()}_${fileName}`;

    const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
    const objectUrl = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;

    return { uploadUrl, objectUrl };
}

/**
 * Generate a presigned GET URL for secure file access (1-hour expiry)
 */
export async function generateDownloadUrl(key: string): Promise<string> {
    const command = new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
    });

    return getSignedUrl(s3Client, command, { expiresIn: 3600 });
}

/**
 * Get the S3 key from a full object URL
 */
export function getKeyFromUrl(objectUrl: string): string {
    const url = new URL(objectUrl);
    return url.pathname.slice(1); // Remove leading /
}

export { s3Client, BUCKET_NAME, MAX_FILE_SIZE, ALLOWED_TYPES };
