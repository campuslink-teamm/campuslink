import { useEffect, useMemo, useRef, useState } from 'react';

import { prepareImageForEditing } from '../utils/imageFormatUtils';
import './ImageAdjustDialog.css';

function getCanvasSize(width, height, aspectRatio) {
  const ratio = aspectRatio || width / height;
  const maxWidth = aspectRatio === 1 ? 512 : aspectRatio ? 1440 : 1600;
  const maxHeight = aspectRatio === 1 ? 512 : aspectRatio ? 480 : 1600;
  const canvasWidth = Math.floor(Math.min(maxWidth, maxHeight * ratio));

  return {
    width: canvasWidth,
    height: Math.floor(canvasWidth / ratio),
  };
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

export default function ImageAdjustDialog({
  file,
  aspectRatio,
  title,
  onCancel,
  onApply,
}) {
  const imageRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const [dimensionsState, setDimensionsState] = useState(null);
  const [preparedFileState, setPreparedFileState] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [horizontalPosition, setHorizontalPosition] = useState(50);
  const [verticalPosition, setVerticalPosition] = useState(50);
  const [applying, setApplying] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const preparedFile = preparedFileState?.source === file
    ? preparedFileState.file
    : null;
  const dimensions = dimensionsState?.source === file
    ? dimensionsState
    : null;
  const error = errorState?.source === file ? errorState.message : '';
  const imageUrl = useMemo(
    () => preparedFile ? URL.createObjectURL(preparedFile) : null,
    [preparedFile]
  );

  useEffect(() => {
    if (imageUrl) {
      return () => URL.revokeObjectURL(imageUrl);
    }

    return undefined;
  }, [imageUrl]);

  useEffect(() => {
    let active = true;

    prepareImageForEditing(file)
      .then((image) => {
        if (active) {
          setPreparedFileState({ source: file, file: image });
          setErrorState({ source: file, message: '' });
        }
      })
      .catch((prepareError) => {
        if (active) {
          setErrorState({
            source: file,
            message: prepareError.message ||
              'Nepavyko paruošti nuotraukos redagavimui.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [file]);

  useEffect(() => {
    if (!dimensions || !imageRef.current || !canvasRef.current) {
      return;
    }

    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context) {
      setErrorState({
        source: file,
        message: 'Nepavyko paruošti nuotraukos redagavimo.',
      });
      return;
    }

    const size = getCanvasSize(
      dimensions.width,
      dimensions.height,
      aspectRatio
    );
    canvas.width = size.width;
    canvas.height = size.height;

    const scale = Math.max(
      size.width / dimensions.width,
      size.height / dimensions.height
    ) * zoom;
    const imageWidth = dimensions.width * scale;
    const imageHeight = dimensions.height * scale;
    const offsetX = -(imageWidth - size.width) * horizontalPosition / 100;
    const offsetY = -(imageHeight - size.height) * verticalPosition / 100;

    context.clearRect(0, 0, size.width, size.height);
    context.drawImage(
      imageRef.current,
      offsetX,
      offsetY,
      imageWidth,
      imageHeight
    );
  }, [
    aspectRatio,
    dimensions,
    file,
    horizontalPosition,
    verticalPosition,
    zoom,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return undefined;
    }

    function handleWheel(event) {
      event.preventDefault();
      setZoom((current) => clamp(current - event.deltaY * 0.002, 1, 3));
    }

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  async function handleApply() {
    const canvas = canvasRef.current;

    if (!canvas || !dimensions) {
      setErrorState({
        source: file,
        message: 'Palaukite, kol nuotrauka bus paruošta.',
      });
      return;
    }

    setApplying(true);
    setErrorState({ source: file, message: '' });

    try {
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(new Error('Nepavyko apdoroti nuotraukos.'));
            }
          },
          'image/jpeg',
          0.9
        );
      });
      const filename = file.name.replace(/\.[^.]+$/, '') || 'nuotrauka';
      await onApply(new File([blob], `${filename}-edited.jpg`, {
        type: 'image/jpeg',
      }));
    } catch (applyError) {
      setErrorState({
        source: file,
        message: applyError.message || 'Nepavyko išsaugoti nuotraukos.',
      });
    } finally {
      setApplying(false);
    }
  }

  function handlePreviewPointerDown(event) {
    if (!dimensions || applying || event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      horizontalPosition,
      verticalPosition,
    };
  }

  function handlePreviewPointerMove(event) {
    const drag = dragRef.current;
    const canvas = canvasRef.current;

    if (
      !drag ||
      drag.pointerId !== event.pointerId ||
      !canvas ||
      !dimensions
    ) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }

    const size = getCanvasSize(
      dimensions.width,
      dimensions.height,
      aspectRatio
    );
    const scale = Math.max(
      size.width / dimensions.width,
      size.height / dimensions.height
    ) * zoom;
    const overflowX = Math.max(0, dimensions.width * scale - size.width);
    const overflowY = Math.max(0, dimensions.height * scale - size.height);
    const deltaX = (event.clientX - drag.clientX) * size.width / rect.width;
    const deltaY = (event.clientY - drag.clientY) * size.height / rect.height;

    setHorizontalPosition(
      clamp(
        drag.horizontalPosition - (overflowX ? deltaX / overflowX * 100 : 0),
        0,
        100
      )
    );
    setVerticalPosition(
      clamp(
        drag.verticalPosition - (overflowY ? deltaY / overflowY * 100 : 0),
        0,
        100
      )
    );
  }

  return (
    <div
      className="image-adjust-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !applying) {
          onCancel();
        }
      }}
    >
      <section
        className="image-adjust-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-adjust-title"
      >
        <button
          className="image-adjust-close"
          type="button"
          onClick={onCancel}
          disabled={applying}
          aria-label="Uždaryti nuotraukos redagavimą"
        >
          ×
        </button>
        <h2 id="image-adjust-title">{title}</h2>
        <p className="image-adjust-instructions">
          Vilkite nuotrauką pele, o ratuku priartinkite arba atitolinkite.
        </p>

        <div className="image-adjust-preview">
          <canvas
            ref={canvasRef}
            aria-label="Nuotraukos apkirpimo peržiūra"
            onPointerDown={handlePreviewPointerDown}
            onPointerMove={handlePreviewPointerMove}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
          />
          <img
            ref={imageRef}
            className="image-adjust-source"
            src={imageUrl ?? undefined}
            alt=""
            onLoad={(event) => {
              if (event.currentTarget.currentSrc !== imageUrl) {
                return;
              }

              setDimensionsState({
                source: file,
                width: event.currentTarget.naturalWidth,
                height: event.currentTarget.naturalHeight,
              });
            }}
            onError={() => setErrorState({
              source: file,
              message:
                'Nepavyko atidaryti nuotraukos. Gali būti, kad naršyklė nepalaiko šio formato.',
            })}
          />
          {!dimensions && !error && <p>Kraunama nuotrauka...</p>}
        </div>

        <label className="image-adjust-control">
          Priartinimas: {zoom.toFixed(1)}×
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
          />
        </label>

        <label className="image-adjust-control">
          Horizontali padėtis
          <input
            type="range"
            min="0"
            max="100"
            value={horizontalPosition}
            onChange={(event) => setHorizontalPosition(Number(event.target.value))}
          />
        </label>

        <label className="image-adjust-control">
          Vertikali padėtis
          <input
            type="range"
            min="0"
            max="100"
            value={verticalPosition}
            onChange={(event) => setVerticalPosition(Number(event.target.value))}
          />
        </label>

        {error && <p className="image-adjust-error" role="alert">{error}</p>}

        <div className="image-adjust-actions">
          <button
            className="image-adjust-cancel"
            type="button"
            onClick={onCancel}
            disabled={applying}
          >
            Atšaukti
          </button>
          <button
            className="image-adjust-save"
            type="button"
            onClick={handleApply}
            disabled={applying || !dimensions}
          >
            {applying ? 'Išsaugoma...' : 'Pritaikyti'}
          </button>
        </div>
      </section>
    </div>
  );
}
