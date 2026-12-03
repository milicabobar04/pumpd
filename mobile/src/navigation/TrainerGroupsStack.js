import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import GroupsScreen from '../screens/trainer/GroupsScreen';
import { stackScreenOptions } from './tabOptions';

const Stack = createNativeStackNavigator();

export default function TrainerGroupsStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="TrainerGroupsList" component={GroupsScreen} options={{ title: 'Moje grupe' }} />
    </Stack.Navigator>
  );
}