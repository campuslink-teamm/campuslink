import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AuthenticatedHeader from '../AuthenticatedHeader';
import Input from './Input';
import Button from './Button';
import BaseCard from './BaseCard';
import ImageAdjustDialog from '../ImageAdjustDialog';
import { isImageFile } from '../../utils/imageFormatUtils';
import {
  ACTIVITY_IMAGE_LIMIT,
  ACTIVITY_IMAGE_SIZE_LIMIT,
  createActivity,
  getActivityById,
  updateActivity,
} from '../../services/activityService';
import './CreatActivityForm.css';
import './ActivityImageUpload.css';

const initialFormData = {
  title: '',
  category: '',
  description: '',
  location: '',
  date: '',
  time: '',
};

export default function CreateActivityForm() {
  const navigate = useNavigate();
  const { activityId } = useParams();
  const editing = Boolean(activityId);
  const [formData, setFormData] = useState(initialFormData);
  const [selectedImages, setSelectedImages] = useState([]);
  const [imageQueue, setImageQueue] = useState([]);
  const [imageToAdjust, setImageToAdjust] = useState(null);
  const [imageEditIndex, setImageEditIndex] = useState(null);
  const selectedImagesRef = useRef([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(editing);

  useEffect(() => {
    if (!editing) return undefined;

    let active = true;
    async function loadActivity() {
      try {
        const activity = await getActivityById(activityId);
        if (!activity) {
          throw new Error('Skelbimas nerastas.');
        }
        if (!activity.canEdit) {
          throw new Error('Galite redaguoti tik savo skelbimus.');
        }

        const startsAt = new Date(activity.starts_at);
        if (Number.isNaN(startsAt.getTime())) {
          throw new Error('Skelbimo data netinkama redagavimui.');
        }
        startsAt.setMinutes(
          startsAt.getMinutes() - startsAt.getTimezoneOffset()
        );
        const [date = '', time = ''] = startsAt.toISOString().slice(0, 16).split('T');

        if (active) {
          setFormData({
            title: activity.title,
            category: activity.category,
            description: activity.description,
            location: activity.location ?? '',
            date,
            time,
          });
        }
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'Nepavyko įkelti skelbimo.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadActivity();
    return () => {
      active = false;
    };
  }, [activityId, editing]);

  useEffect(() => () => {
    selectedImagesRef.current.forEach(({ previewUrl }) => {
      URL.revokeObjectURL(previewUrl);
    });
  }, []);

  function replaceSelectedImages(files) {
    selectedImagesRef.current.forEach(({ previewUrl }) => {
      URL.revokeObjectURL(previewUrl);
    });

    const images = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    selectedImagesRef.current = images;
    setSelectedImages(images);
  }

  const handleChange = (field) => (event) => {
    setFormData((current) => ({
      ...current,
      [field]: event.target.value,
    }));
    setError('');
  };

  function handleImageChange(event) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';

    if (files.length + selectedImagesRef.current.length > ACTIVITY_IMAGE_LIMIT) {
      setError(`Pasirinkite ne daugiau kaip ${ACTIVITY_IMAGE_LIMIT} nuotraukų.`);
      return;
    }

    if (files.some((file) => !isImageFile(file))) {
      setError('Pasirinkite tik nuotraukų failus.');
      return;
    }

    if (files.some((file) => file.size > ACTIVITY_IMAGE_SIZE_LIMIT)) {
      setError('Vienos nuotraukos dydis negali viršyti 5 MB.');
      return;
    }

    setImageQueue(files);
    setImageToAdjust(files[0] ?? null);
    setImageEditIndex(null);
    setError('');
  }

  function handleAdjustedImage(file) {
    const updatedImages = [...selectedImagesRef.current];
    const newImage = {
      file,
      previewUrl: URL.createObjectURL(file),
    };

    if (imageEditIndex !== null) {
      URL.revokeObjectURL(updatedImages[imageEditIndex].previewUrl);
      updatedImages[imageEditIndex] = newImage;
      selectedImagesRef.current = updatedImages;
      setSelectedImages(updatedImages);
      setImageToAdjust(null);
      setImageEditIndex(null);
      return;
    }

    updatedImages.push(newImage);
    selectedImagesRef.current = updatedImages;
    setSelectedImages(updatedImages);

    const remaining = imageQueue.slice(1);
    setImageQueue(remaining);
    setImageToAdjust(remaining[0] ?? null);
  }

  function cancelImageAdjustments() {
    setImageQueue([]);
    setImageToAdjust(null);
    setImageEditIndex(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (
      formData.title.trim().length < 3 ||
      !formData.category ||
      !formData.description.trim() ||
      !formData.date ||
      !formData.time
    ) {
      setError('Užpildykite visus privalomus laukus. Pavadinimas turi būti bent 3 simbolių.');
      return;
    }

    setSaving(true);

    try {
      if (editing) {
        await updateActivity({ ...formData, id: activityId });
        navigate(`/activities/${activityId}`, { replace: true });
      } else {
        await createActivity({
          ...formData,
          images: selectedImages.map(({ file }) => file),
        });
        navigate('/feed', { replace: true });
      }
    } catch (submitError) {
      setError(
        submitError.message ||
        'Nepavyko paskelbti veiklos. Patikrinkite duomenis ir bandykite dar kartą.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="create-activity-page">
      <AuthenticatedHeader />
      <main className="create-activity-wrapper">
        <header className="create-activity-header">
          <h1>{editing ? 'Redaguoti skelbimą' : 'Sukurti veiklą'}</h1>
          <p>
            {editing
              ? 'Atnaujinkite savo skelbimo informaciją.'
              : 'Pakvieskite kitus studentus prisijungti prie veiklos.'}
          </p>
        </header>

        <BaseCard>
          {loading ? (
            <p>Kraunamas skelbimas...</p>
          ) : (
          <form onSubmit={handleSubmit}>
          <div className="form-row-two-cols">
            <Input
              id="activity-title"
              label="Pavadinimas *"
              placeholder="Pvz., Stalo žaidimų vakaras"
              value={formData.title}
              onChange={handleChange('title')}
              required
            />

            <div className="campus-input-group">
              <label className="campus-input-label" htmlFor="activity-category">
                Kategorija *
              </label>
              <select
                id="activity-category"
                className="campus-input"
                value={formData.category}
                onChange={handleChange('category')}
                required
              >
                <option value="">Pasirinkite kategoriją</option>
                <option value="laisvalaikis">Laisvalaikis</option>
                <option value="sportas">Sportas</option>
                <option value="mokslai">Mokslai</option>
                <option value="kultura">Kultūra</option>
                <option value="kita">Kita</option>
              </select>
            </div>
          </div>

          <div className="campus-input-group">
            <label className="campus-input-label" htmlFor="activity-description">
              Aprašymas *
            </label>
            <textarea
              id="activity-description"
              className="campus-input campus-textarea"
              placeholder="Aprašykite veiklą ir svarbią informaciją."
              value={formData.description}
              onChange={handleChange('description')}
              required
            />
          </div>

          <div className="campus-input-group activity-image-upload">
            <label className="campus-input-label" htmlFor="activity-images">
              Nuotraukos (neprivaloma)
            </label>
            <input
              id="activity-images"
              className="campus-input"
              type="file"
              accept="image/*,.heic,.heics,.heif,.heifs,.tif,.tiff"
              multiple
              onChange={handleImageChange}
              disabled={saving || editing || Boolean(imageToAdjust)}
              aria-describedby="activity-image-help"
            />
            <p id="activity-image-help" className="activity-image-help">
              {editing
                ? 'Redaguojant skelbimą nuotraukos kol kas nekeičiamos.'
                : `Iki ${ACTIVITY_IMAGE_LIMIT} įvairių formatų nuotraukų, kiekviena iki 5 MB.`}
            </p>

            {selectedImages.length > 0 && (
              <div className="activity-image-previews">
                {selectedImages.map(({ file, previewUrl }, index) => (
                  <figure className="activity-image-preview" key={previewUrl}>
                    <img src={previewUrl} alt={`Pasirinkta: ${file.name}`} />
                    <figcaption>{file.name}</figcaption>
                    <button
                      type="button"
                      onClick={() => {
                        setImageToAdjust(file);
                        setImageEditIndex(index);
                      }}
                      disabled={saving || Boolean(imageToAdjust)}
                    >
                      Koreguoti
                    </button>
                    <button
                      type="button"
                      onClick={() => replaceSelectedImages(
                        selectedImagesRef.current
                          .filter((_, imageIndex) => imageIndex !== index)
                          .map(({ file }) => file)
                      )}
                      disabled={saving}
                    >
                      Pašalinti
                    </button>
                  </figure>
                ))}
              </div>
            )}
          </div>

          <Input
            id="activity-location"
            label="Vieta"
            placeholder="Pvz., VU bibliotekos kiemas"
            value={formData.location}
            onChange={handleChange('location')}
          />

          <div className="form-row-two-cols">
            <Input
              id="activity-date"
              type="date"
              label="Data *"
              value={formData.date}
              onChange={handleChange('date')}
              required
            />
            <Input
              id="activity-time"
              type="time"
              label="Laikas *"
              value={formData.time}
              onChange={handleChange('time')}
              required
            />
          </div>

          {error && (
            <p className="form-error-text" role="alert">
              {error}
            </p>
          )}

          <div className="form-actions-right">
            <button
              className="cancel-outline-btn"
              type="button"
              onClick={() => navigate(editing ? `/activities/${activityId}` : '/feed')}
              disabled={saving}
            >
              Atšaukti
            </button>
            <Button type="submit" disabled={saving}>
              {saving
                ? editing ? 'Išsaugoma...' : 'Skelbiama...'
                : editing ? 'Išsaugoti pakeitimus' : 'Paskelbti veiklą'}
            </Button>
          </div>
          </form>
          )}
        </BaseCard>
      </main>
      {imageToAdjust && (
        <ImageAdjustDialog
          key={`${imageEditIndex ?? 'new'}-${imageToAdjust.name}`}
          file={imageToAdjust}
          aspectRatio={4 / 3}
          title="Koreguoti veiklos nuotrauką"
          onCancel={cancelImageAdjustments}
          onApply={handleAdjustedImage}
        />
      )}
    </div>
  );
}
