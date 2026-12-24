import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { stackScreenOptions } from './tabOptions';
import ScheduleScreen from '../screens/trainer/ScheduleScreen';
import SessionFormScreen from '../screens/trainer/SessionFormScreen';
import ProgramFormScreen from '../screens/trainer/ProgramFormScreen';

const Stack = createNativeStackNavigator();

export default function TrainerScheduleStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="TrainerScheduleDay" component={ScheduleScreen} options={{ title: 'Raspored' }} />
      <Stack.Screen name="TrainerSessionForm" component={SessionFormScreen} options={{ title: 'Termin' }} />
      <Stack.Screen name="TrainerProgramForm" component={ProgramFormScreen} options={{ title: 'Program' }} />
    </Stack.Navigator>
  );
}
