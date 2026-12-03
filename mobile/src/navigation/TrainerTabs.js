import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ProfileScreen from '../screens/common/ProfileScreen';
import { tabScreenOptions, tabIcon } from './tabOptions';
import { TrainerPlansStack } from './PlansStack';
import TrainerScheduleStack from './TrainerScheduleStack';
import TrainerGroupsStack from './TrainerGroupsStack';

const Tab = createBottomTabNavigator();

export default function TrainerTabs() {
  return (
    <Tab.Navigator screenOptions={tabScreenOptions}>
      <Tab.Screen
        name="TrainerGroups"
        component={TrainerGroupsStack}
        options={{ title: 'Moje grupe', headerShown: false, tabBarIcon: tabIcon('people-outline', 'people') }}
      />
      <Tab.Screen
        name="TrainerPlans"
        component={TrainerPlansStack}
        options={{
          title: 'Planovi treninga',
          headerShown: false,
          tabBarIcon: tabIcon('dumbbell', 'dumbbell', MaterialCommunityIcons),
        }}
      />
      <Tab.Screen
        name="TrainerSchedule"
        component={TrainerScheduleStack}
        options={{ title: 'Raspored', headerShown: false, tabBarIcon: tabIcon('calendar-outline', 'calendar') }}
      />
      <Tab.Screen
        name="TrainerProfile"
        component={ProfileScreen}
        options={{ title: 'Profil', tabBarIcon: tabIcon('person-outline', 'person') }}
      />
    </Tab.Navigator>
  );
}
