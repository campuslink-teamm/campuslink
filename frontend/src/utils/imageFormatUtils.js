const imageFileExtensions =
  /\.(avif|bmp|dib|gif|heic|heics|heif|heifs|ico|jfif|jpe?g|jxl|png|svg|tif|tiff|webp)$/i;

function getImageFormat(file) {
  const type = file.type.toLowerCase();
  const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0];

  if (
    ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence']
      .includes(type) ||
    ['.heic', '.heics', '.heif', '.heifs'].includes(extension)
  ) {
    return 'heif';
  }

  if (
    ['image/tiff', 'image/x-tiff'].includes(type) ||
    ['.tif', '.tiff'].includes(extension)
  ) {
    return 'tiff';
  }

  return null;
}

function getFileNameWithExtension(file, extension) {
  const name = file.name.replace(/\.[^.]+$/, '') || 'nuotrauka';
  return `${name}.${extension}`;
}

async function convertHeifToJpeg(file) {
  try {
    const { default: heic2any } = await import('heic2any');
    const result = await heic2any({
      blob: file,
      toType: 'image/jpeg',
      quality: 0.95,
    });
    const image = Array.isArray(result) ? result[0] : result;

    if (!image) {
      throw new Error('HEIF nuotraukoje nerastas vaizdas.');
    }

    return new File(
      [image],
      getFileNameWithExtension(file, 'jpg'),
      { type: 'image/jpeg' }
    );
  } catch (error) {
    throw new Error(
      `Nepavyko konvertuoti HEIC/HEIF nuotraukos: ${error.message}`,
      { cause: error }
    );
  }
}

async function convertTiffToPng(file) {
  try {
    const { default: UTIF } = await import('utif');
    const buffer = await file.arrayBuffer();
    const pages = UTIF.decode(buffer);
    const page = pages[0];

    if (!page) {
      throw new Error('TIFF nuotraukoje nerastas vaizdas.');
    }

    UTIF.decodeImage(buffer, page, pages);

    const canvas = document.createElement('canvas');
    canvas.width = page.width;
    canvas.height = page.height;
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('Nepavyko paruošti TIFF nuotraukos.');
    }

    const imageData = context.createImageData(page.width, page.height);
    imageData.data.set(UTIF.toRGBA8(page));
    context.putImageData(imageData, 0, 0);

    const png = await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Nepavyko konvertuoti TIFF nuotraukos.'));
        }
      }, 'image/png');
    });

    return new File(
      [png],
      getFileNameWithExtension(file, 'png'),
      { type: 'image/png' }
    );
  } catch (error) {
    throw new Error(
      `Nepavyko konvertuoti TIFF nuotraukos: ${error.message}`,
      { cause: error }
    );
  }
}

export function isImageFile(file) {
  return file.type.toLowerCase().startsWith('image/') ||
    imageFileExtensions.test(file.name);
}

export async function prepareImageForEditing(file) {
  const format = getImageFormat(file);

  if (format === 'heif') {
    return convertHeifToJpeg(file);
  }

  if (format === 'tiff') {
    return convertTiffToPng(file);
  }

  return file;
}
