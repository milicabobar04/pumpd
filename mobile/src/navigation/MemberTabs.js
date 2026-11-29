import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import FeedScreen from '../screens/member/FeedScreen';
import ProfileScreen from '../screens/common/ProfileScreen';
import { tabScreenOptions, tabIcon } from './tabOptions';
import { MemberTrainingsStack } from './PlansStack';
import MemberTrainersStack from './MemberTrainersStack';

const Tab = createBottomTabNavigator();


export default function MemberTabs() {
  return (
    <Tab.Navigator screenOptions={tabScreenOptions}>
      <Tab.Screen
        name="MemberHome"
        component={FeedScreen}
        options={{ title: 'Početna', tabBarIcon: tabIcon('home-outline', 'home') }}
      />
      <Tab.Screen
        name="MemberTrainings"
        component={MemberTrainingsStack}
        options={{
          title: 'Treninzi',
          headerShown: false,
          tabBarIcon: tabIcon('dumbbell', 'dumbbell', MaterialCommunityIcons),
        }}
      />
      <Tab.Screen
        name="MemberTrainers"
        component={MemberTrainersStack}
        options={{
          title: 'Pretraga trenera',
          headerShown: false,
          tabBarIcon: tabIcon('search-outline', 'search'),
        }}
      />
      <Tab.Screen
        name="MemberProfile"
        component={ProfileScreen}
        options={{ title: 'Profil', tabBarIcon: tabIcon('person-outline', 'person') }}
      />
      
    </Tab.Navigator>
  );
}
