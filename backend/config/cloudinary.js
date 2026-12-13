const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const mriStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'alzheimers/mri',
    allowed_formats: ['jpg', 'jpeg', 'png', 'dcm', 'nii'],
    transformation: [{ quality: 'auto' }],
  },
});

const prescriptionStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'alzheimers/prescriptions',
    allowed_formats: ['jpg', 'jpeg', 'png', 'pdf'],
  },
});

const uploadMRI = multer({ storage: mriStorage, limits: { fileSize: 20 * 1024 * 1024 } });
const uploadPrescription = multer({ storage: prescriptionStorage, limits: { fileSize: 10 * 1024 * 1024 } });

module.exports = { cloudinary, uploadMRI, uploadPrescription };
