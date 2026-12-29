import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppHeader } from '../components';
import MenuScreen from '../screens/common/MenuScreen';
import GroupTrainingsScreen from '../screens/member/GroupTrainingsScreen';
import MemberScheduleScreen from '../screens/member/MemberScheduleScreen';
import ProgramsScreen from '../screens/member/ProgramsScreen';
import TrainingHistoryScreen from '../screens/member/TrainingHistoryScreen';
import PlansScreen from '../screens/plans/PlansScreen';
import PlanDetailsScreen from '../screens/plans/PlanDetailsScreen';
import PlanFormScreen from '../screens/plans/PlanFormScreen';

const Stack = createNativeStackNavigator();

const screenOptions = {
  header: ({ navigation, back }) => <AppHeader navigation={navigation} showBack={!!back} />,
  animation: 'slide_from_right',
};


const planScreens = (
  <>
    <Stack.Screen name="Plans" component={PlansScreen} options={{ title: 'Planovi treninga' }} />
    <Stack.Screen name="PlanDetails" component={PlanDetailsScreen} options={{ title: 'Plan treninga' }} />
    <Stack.Screen name="PlanForm" component={PlanFormScreen} options={{ title: 'Plan treninga' }} />
  </>
);

const MEMBER_TRAININGS_MENU = [
  { label: 'Moj raspored', screen: 'MemberSchedule', icon: 'calendar-account', iconSet: 'mci' },
  { label: 'Planovi treninga', screen: 'Plans', icon: 'clipboard-text-outline', iconSet: 'mci' },
  { label: 'Programi', screen: 'MemberPrograms', icon: 'calendar-sync', iconSet: 'mci' },
  { label: 'Grupni termini', screen: 'MemberGroupSessions', icon: 'account-group', iconSet: 'mci' },
];

const MemberTrainingsHome = ({ navigation }) => (
  <MenuScreen navigation={navigation} items={MEMBER_TRAININGS_MENU} />
);

export function MemberTrainingsStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="MemberTrainingsHome" component={MemberTrainingsHome} options={{ title: 'Treninzi' }} />
      {planScreens}
      <Stack.Screen name="MemberSchedule" component={MemberScheduleScreen} options={{ title: 'Moj raspored' }} />
      <Stack.Screen name="MemberGroupSessions" component={GroupTrainingsScreen} options={{ title: 'Grupni termini' }} />
      <Stack.Screen name="MemberPrograms" component={ProgramsScreen} options={{ title: 'Programi' }} />
      <Stack.Screen name="MemberHistory" component={TrainingHistoryScreen} options={{ title: 'Istorija treninga' }} />
    </Stack.Navigator>
  );
}

export function TrainerPlansStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      {planScreens}
    </Stack.Navigator>
  );
}