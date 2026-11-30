import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';

// Fades in smoothly with a slight upward slide. `index` staggers the entrance.
// Changing the component's `key` restarts the animation (useful when content changes).
export function FadeInView({ children, index = 0, distance = 20 }: { children: ReactNode; index?: number; distance?: number }) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(value, {
      toValue: 1,
      duration: 360,
      delay: Math.min(index, 8) * 60,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [value, index]);
  return (
    <Animated.View
      style={{
        opacity: value,
        transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
      }}>
      {children}
    </Animated.View>
  );
}
