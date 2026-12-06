import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import GroupsScreen from '../screens/trainer/GroupsScreen';
import GroupMembersScreen from '../screens/trainer/GroupMembersScreen';
import AddGroupMemberScreen from '../screens/trainer/AddGroupMemberScreen';
import { stackScreenOptions } from './tabOptions';

const Stack = createNativeStackNavigator();

export default function TrainerGroupsStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="TrainerGroupsList" component={GroupsScreen} options={{ title: 'Moje grupe' }} />
      <Stack.Screen name="TrainerGroupMembers" component={GroupMembersScreen} options={{ title: 'Članovi grupe' }} />
      <Stack.Screen name="TrainerAddGroupMember" component={AddGroupMemberScreen} options={{ title: 'Dodavanje člana' }} />
    </Stack.Navigator>
  );
}