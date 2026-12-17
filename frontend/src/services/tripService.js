import { getSupabaseClient } from '../supabase/supabaseClient';
import { getPublicStudentProfiles } from './profileService';

const tripFields = `
  id,
  driver_id,
  origin,
  destination,
  departure_at,
  passenger_seats,
  seats_booked,
  price_per_seat,
  notes,
  passengers:trip_passengers(passenger_id, passenger_name)
`;

async function getSignedInUser(client) {
  const { data, error } = await client.auth.getUser();

  if (error) {
    throw error;
  }

  if (!data.user) {
    throw new Error('You must be signed in to manage trips.');
  }

  return data.user;
}

export async function getTrips() {
  const client = getSupabaseClient();
  const user = await getSignedInUser(client);
  const [tripResult, adminResult] = await Promise.all([
    client
      .from('trips')
      .select(tripFields)
      .gte('departure_at', new Date().toISOString())
      .order('departure_at', { ascending: true }),
    client.rpc('is_current_user_admin'),
  ]);

  if (tripResult.error) throw tripResult.error;
  if (adminResult.error) throw adminResult.error;

  const tripsData = tripResult.data ?? [];
  const studentIds = tripsData.flatMap((trip) => [
    trip.driver_id,
    ...(trip.passengers ?? []).map((passenger) => passenger.passenger_id),
  ]);
  const studentProfiles = await getPublicStudentProfiles(studentIds);
  const profilesById = new Map(
    studentProfiles.map((profile) => [profile.student_id, profile])
  );

  return {
    currentUserId: user.id,
    isAdmin: adminResult.data === true,
    trips: tripsData.map((trip) => ({
      ...trip,
      canEdit: trip.driver_id === user.id,
      canDelete:
        trip.driver_id === user.id || adminResult.data === true,
      driverProfile: profilesById.get(trip.driver_id) ?? null,
      passengers: (trip.passengers ?? []).map((passenger) => {
        const profile = profilesById.get(passenger.passenger_id);
        const profileName = [profile?.first_name, profile?.last_name]
          .map((name) => name?.trim())
          .filter(Boolean)
          .join(' ');
        const storedName = passenger.passenger_name?.trim();
        const isPlaceholderName = /^(studentas|studentė)$/i.test(
          storedName ?? ''
        );

        return {
          ...passenger,
          ...profile,
          display_name:
            profileName ||
            (isPlaceholderName ? 'Vardas nenurodytas' : storedName) ||
            'Vardas nenurodytas',
        };
      }),
      seatsLeft: Math.max(0, trip.passenger_seats - trip.seats_booked),
    })),
  };
}

export async function updateTrip(tripId, {
  origin,
  destination,
  departureDate,
  departureTime,
  passengerSeats,
  pricePerSeat,
  notes,
}) {
  const client = getSupabaseClient();
  const user = await getSignedInUser(client);
  const { data: existingTrip, error: existingTripError } = await client
    .from('trips')
    .select('seats_booked')
    .eq('id', tripId)
    .eq('driver_id', user.id)
    .maybeSingle();

  if (existingTripError) throw existingTripError;
  if (!existingTrip) {
    throw new Error('Kelionė nerasta arba neturite teisės jos redaguoti.');
  }

  const departureAt = new Date(`${departureDate}T${departureTime}`);
  const seats = Number(passengerSeats);
  const price = Number(pricePerSeat);
  if (Number.isNaN(departureAt.getTime()) || departureAt <= new Date()) {
    throw new Error('Įveskite tinkamą būsimą išvykimo datą ir laiką.');
  }
  if (
    !Number.isInteger(seats) ||
    seats < 1 ||
    seats < existingTrip.seats_booked
  ) {
    throw new Error(
      `Laisvų vietų skaičius negali būti mažesnis už jau prisijungusių keleivių skaičių (${existingTrip.seats_booked}).`
    );
  }
  if (!Number.isFinite(price) || price < 0) {
    throw new Error('Įveskite tinkamą kainą vienam keleiviui.');
  }
  if (origin.trim().length < 2 || destination.trim().length < 2) {
    throw new Error('Įrašykite išvykimo ir atvykimo miestus.');
  }

  const { data, error } = await client
    .from('trips')
    .update({
      origin: origin.trim(),
      destination: destination.trim(),
      departure_at: departureAt.toISOString(),
      passenger_seats: seats,
      price_per_seat: price,
      notes: notes.trim() || null,
    })
    .eq('id', tripId)
    .eq('driver_id', user.id)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error('Kelionė nerasta arba neturite teisės jos redaguoti.');
  }
}

export async function deleteTrip(tripId) {
  const client = getSupabaseClient();
  const user = await getSignedInUser(client);
  const { data: trip, error: tripError } = await client
    .from('trips')
    .select('driver_id')
    .eq('id', tripId)
    .maybeSingle();

  if (tripError) throw tripError;
  if (!trip) throw new Error('Kelionė nerasta.');

  if (trip.driver_id === user.id) {
    await callTripAction('cancel_trip', tripId);
    return;
  }

  const { data: isAdmin, error: adminError } = await client.rpc(
    'is_current_user_admin'
  );
  if (adminError) throw adminError;
  if (isAdmin !== true) {
    throw new Error('Neturite teisės ištrinti šios kelionės.');
  }

  const { data, error } = await client
    .from('trips')
    .delete()
    .eq('id', tripId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error('Kelionė nerasta arba neturite teisės jos ištrinti.');
  }
}

export async function createTrip({
  origin,
  destination,
  departureDate,
  departureTime,
  passengerSeats,
  pricePerSeat,
  notes,
}) {
  const client = getSupabaseClient();
  const user = await getSignedInUser(client);
  const departureAt = new Date(`${departureDate}T${departureTime}`);
  const seats = Number(passengerSeats);
  const price = Number(pricePerSeat);

  if (Number.isNaN(departureAt.getTime()) || departureAt <= new Date()) {
    throw new Error('Enter a valid future departure date and time.');
  }

  if (!Number.isInteger(seats) || seats < 1) {
    throw new Error('Enter at least one passenger seat.');
  }

  if (!Number.isFinite(price) || price < 0) {
    throw new Error('Enter a valid price per seat.');
  }

  const { error } = await client.from('trips').insert({
    driver_id: user.id,
    origin: origin.trim(),
    destination: destination.trim(),
    departure_at: departureAt.toISOString(),
    passenger_seats: seats,
    price_per_seat: price,
    notes: notes.trim() || null,
  });

  if (error) {
    throw error;
  }
}

async function callTripAction(functionName, tripId) {
  const { error } = await getSupabaseClient().rpc(functionName, {
    p_trip_id: tripId,
  });

  if (error) {
    throw error;
  }
}

export function joinTrip(tripId) {
  return joinTripWithProfile(tripId);
}

async function joinTripWithProfile(tripId) {
  const client = getSupabaseClient();
  const user = await getSignedInUser(client);
  const { data: profile, error } = await client
    .from('profiles')
    .select('first_name, last_name')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!profile?.first_name?.trim() || !profile?.last_name?.trim()) {
    throw new Error(
      'Prieš prisijungdami prie kelionės, „Mano profilyje“ įrašykite vardą ir pavardę.'
    );
  }

  await callTripAction('join_trip', tripId);
}

export function leaveTrip(tripId) {
  return callTripAction('leave_trip', tripId);
}

export function cancelTrip(tripId) {
  return callTripAction('cancel_trip', tripId);
}
