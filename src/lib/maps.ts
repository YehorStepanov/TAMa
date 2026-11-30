import { Alert, Linking } from 'react-native';

// Opens Google Maps with directions from the current location to the event's address.
// No API keys or permissions required: just the address specified in the event.
export function openDirections(address: string) {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
  Linking.openURL(url).catch(() => Alert.alert('Cannot open Google Maps', 'Check that a maps app or a browser is installed.'));
}
