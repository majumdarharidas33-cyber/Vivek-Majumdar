
import { useState, useEffect } from 'react';

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface GeolocationState {
  coordinates: Coordinates | null;
  error: GeolocationPositionError | null;
  loading: boolean;
}

const useGeolocation = (enabled: boolean = false) => {
  const [state, setState] = useState<GeolocationState>({
    coordinates: null,
    error: null,
    loading: enabled,
  });

  useEffect(() => {
    if (!enabled) {
      setState({ coordinates: null, error: null, loading: false });
      return;
    }

    if (!navigator.geolocation) {
      // Geolocation is not supported by this browser.
      return;
    }

    setState(prevState => ({ ...prevState, loading: true }));

    const onSuccess = (position: GeolocationPosition) => {
      setState({
        coordinates: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        },
        error: null,
        loading: false,
      });
    };

    const onError = (error: GeolocationPositionError) => {
      setState({
        coordinates: null,
        error,
        loading: false,
      });
    };

    const watcher = navigator.geolocation.watchPosition(onSuccess, onError);

    return () => navigator.geolocation.clearWatch(watcher);
  }, [enabled]);

  return state;
};

export default useGeolocation;
