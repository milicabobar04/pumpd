import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { theme } from '../theme';
import { useAuth } from '../context/AuthContext';
import { AppHeader, hasNotifications } from '../components';
import NotificationsScreen from '../screens/common/NotificationsScreen';
import SettingsScreen from '../screens/common/SettingsScreen';
import ReportIssueScreen from '../screens/public/ReportIssueScreen';
import AuthStack from './AuthStack';
import MemberTabs from './MemberTabs';
import TrainerTabs from './TrainerTabs';
import WorkerStack from './WorkerStack';
import AdminStack from './AdminStack';
import MyMembershipScreen from '../screens/member/MyMembershipScreen';
import GymOccupancyScreen from '../screens/member/GymOccupancyScreen';
import TrainerReviewsScreen from '../screens/trainer/TrainerReviewsScreen';
import TrainerPostsScreen from '../screens/trainer/TrainerPostsScreen';
import TrainerPostFormScreen from '../screens/trainer/TrainerPostFormScreen';
import TrainerGroupRequestsScreen from '../screens/trainer/TrainerGroupRequestsScreen';
import SavedPostsScreen from '../screens/member/SavedPostsScreen';
import TrainerProfileScreen from '../screens/member/TrainerProfileScreen';
import TrainerReviewScreen from '../screens/member/TrainerReviewScreen';

const Stack = createNativeStackNavigator();

const ROLE_NAVIGATORS = {
  MEMBER: MemberTabs,
  TRAINER: TrainerTabs,
  WORKER: WorkerStack,
  ADMIN: AdminStack,
};


const innerScreenOptions = {
  headerShown: true,
  animation: 'slide_from_right',
  header: ({ navigation }) => <AppHeader navigation={navigation} showBack />,
};


const forcedPasswordOptions = {
  headerShown: true,
  header: ({ navigation }) => <AppHeader navigation={navigation} minimal />,
};


export default function RootNavigator() {
  const { isSignedIn, isRestoring, role, mustChangePassword, signOut } = useAuth();
  const RoleTabs = ROLE_NAVIGATORS[role];


  const unknownRole = isSignedIn && !RoleTabs;
  useEffect(() => {
    if (unknownRole) {
      console.warn(`Nepoznata uloga "${role}", sesija se briše.`);
      signOut();
    }
  }, [unknownRole, role, signOut]);

  if (isRestoring) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={theme.colors.primary} accessibilityLabel="Učitavanje" />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
      {isSignedIn && RoleTabs && mustChangePassword ? (
        <Stack.Screen
          name="ForcedPasswordChange"
          component={SettingsScreen}
          options={forcedPasswordOptions}
        />
      ) : isSignedIn && RoleTabs ? (
        <>
          <Stack.Screen name={`App_${role}`} component={RoleTabs} />

          <Stack.Group screenOptions={innerScreenOptions}>
            {hasNotifications(role) ? (
              <Stack.Screen
                name="Notifications"
                component={NotificationsScreen}
                options={{ title: 'Obavještenja' }}
              />
            ) : null}

            {role === 'MEMBER' ? (
              <>
                <Stack.Screen name="MyMembership" component={MyMembershipScreen} options={{ title: 'Moja članarina' }} />
                <Stack.Screen name="GymOccupancy" component={GymOccupancyScreen} options={{ title: 'Zauzetost teretane' }} />
                <Stack.Screen name="SavedPosts" component={SavedPostsScreen} options={{ title: 'Sačuvane objave' }} />
                <Stack.Screen name="MemberTrainerProfile" component={TrainerProfileScreen} options={{ title: 'Profil trenera' }} />
                <Stack.Screen name="MemberTrainerReview" component={TrainerReviewScreen} options={{ title: 'Recenzija' }} />
              </>
            ) : null}

            {role === 'TRAINER' ? (
              <>
                <Stack.Screen name="TrainerReviews" component={TrainerReviewsScreen} options={{ title: 'Moje recenzije' }} />
                <Stack.Screen name="TrainerPosts" component={TrainerPostsScreen} options={{ title: 'Moje objave' }} />
                <Stack.Screen name="TrainerPostForm" component={TrainerPostFormScreen} options={{ title: 'Nova objava' }} />
                <Stack.Screen name="TrainerGroupRequests" component={TrainerGroupRequestsScreen} options={{ title: 'Zahtjevi za grupne treninge' }} />
              </>
            ) : null}

            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{ title: 'Podešavanja naloga' }}
            />
            <Stack.Screen
              name="ReportIssue"
              component={ReportIssueScreen}
              options={{ title: 'Prijava problema' }}
              initialParams={{ embedded: true }}
            />
          </Stack.Group>
        </>
      ) : (
        <Stack.Screen name="Auth" component={AuthStack} />
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
