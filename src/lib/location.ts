/**
 * Location data to save to database
 */
export interface LocationData {
  city: string | null;
  state: string | null;
  country: string | null;
}

/**
 * Fetches the visitor's rough location from functions/geo.js
 */
export async function fetchLocationData(): Promise<LocationData | null> {
  try {
    const response = await fetch('/geo');
    return await response.json();
  } catch (error) {
    console.error('Error fetching location data:', error);
    return null;
  }
}
