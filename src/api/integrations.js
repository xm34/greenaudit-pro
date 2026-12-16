import { base44 } from './base44Client';

export const Core = base44.integrations.Core;

// Resolve lazily so a method added to the SDK later still works.
const core = (name) => (...args) => base44.integrations.Core[name](...args);

export const InvokeLLM = core('InvokeLLM');
export const SendEmail = core('SendEmail');
export const SendSMS = core('SendSMS');
export const UploadFile = core('UploadFile');
export const UploadPrivateFile = core('UploadPrivateFile');
export const CreateFileSignedUrl = core('CreateFileSignedUrl');
export const GenerateImage = core('GenerateImage');
export const ExtractDataFromUploadedFile = core('ExtractDataFromUploadedFile');
