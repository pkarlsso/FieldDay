/* global jest, test, expect */
import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import MapScreen from '../src/fieldday/screens/MapScreen';
import { loadDiscoverySessions } from '../src/fieldday/discovery';

jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Container = ({ children, ...props }) => React.createElement(View, props, children);
  return { __esModule: true, default: Container, Marker: Container, Callout: Container, PROVIDER_GOOGLE: 'google' };
});
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { MaterialCommunityIcons: ({ name }) => React.createElement(Text, null, `icon:${name}`) };
});
jest.mock('../src/fieldday/discovery', () => ({
  getDiscoveryOrigin: jest.fn().mockResolvedValue(null),
  loadDiscoverySessions: jest.fn(),
}));
jest.mock('../src/fieldday/useSessionUpdates', () => ({ useSessionUpdates: jest.fn() }));
jest.mock('../src/api', () => ({ graphql: jest.fn().mockResolvedValue({}) }));

test('a live session with a mixed-case sport renders its basketball marker', async () => {
  loadDiscoverySessions.mockResolvedValue([{
    id: 'session-1', sport: '  bAsKeTbAlL  ', location: 'Court',
    startsAt: '2026-12-10T18:00:00Z', locationPoint: { coordinates: [-86.9, 40.4] },
  }]);
  const screen = render(React.createElement(MapScreen));
  await waitFor(() => expect(screen.getByText('icon:basketball')).toBeTruthy());
  expect(screen.queryByText('icon:dumbbell')).toBeNull();
});
