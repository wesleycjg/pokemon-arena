import { Redirect, useLocalSearchParams } from 'expo-router';
export default function JoinLink() {
  const params = useLocalSearchParams<{server?:string;room?:string}>();
  return <Redirect href={{ pathname: '/', params }} />;
}
