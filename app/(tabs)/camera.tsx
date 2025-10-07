import React, { useState } from 'react';
import { View, Button, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';

export default function TestCameraScreen() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [recognizedText, setRecognizedText] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const testCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('تم رفض صلاحية الكاميرا.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        console.log('Captured URI:', uri);
        setImageUri(uri);
        setLoading(true);

        // تحويل الصورة إلى Base64 بدون الجزء data:image/png;base64,
        let base64 = '';
        try {
          const response = await fetch(uri);
          const blob = await response.blob();

          const reader = new FileReader();
          reader.readAsDataURL(blob);
          base64 = await new Promise<string>((resolve, reject) => {
            reader.onloadend = () => {
              const base64data = (reader.result as string).split(',')[1]; // remove prefix
              resolve(base64data);
            };
            reader.onerror = (err) => reject(err);
          });

          console.log('Base64 length:', base64.length);
        } catch (err) {
          console.log('Error converting to Base64:', err);
          Alert.alert('حدث خطأ أثناء معالجة الصورة.');
          setLoading(false);
          return;
        }

        // Clean Base64 (remove prefix if exists)
        const cleanedBase64 = base64.replace(/^data:image\/\w+;base64,/, '');

        // إرسال الصورة للسيرفر مع Axios
        try {
          const response = await axios.post(
            'http://172.24.96.1:8082/scan',
            { imageBase64: cleanedBase64 },
            {
              headers: { 'Content-Type': 'application/json' },
              timeout: 30000,
            }
          );

          console.log('Server Response:', response.data);

          if (response.status === 200 && response.data?.scannedText) {
            setRecognizedText(response.data.scannedText);
            Alert.alert('تم التعرف على النص بنجاح!');
          } else if (response.data?.error) {
            console.log('Server returned error:', response.data.error);
            Alert.alert(`حدث خطأ من السيرفر: ${response.data.error}`);
          } else {
            Alert.alert('حصل خطأ أثناء التعرف على النص.');
          }
        } catch (apiError: any) {
          console.log('API Error:', apiError.message);
          if (apiError.response) {
            console.log('Response Data:', apiError.response.data);
            Alert.alert('...حدث خطأ أثناء الاتصال بالسيرفر.', JSON.stringify(apiError.response.data));
          } else {
            Alert.alert('حدث خطأ أثناء الاتصال بالسيرفر.');
          }
        } finally {
          setLoading(false);
        }
      } else {
        Alert.alert('لم يتم التقاط أي صورة.');
      }
    } catch (error) {
      console.log('Camera / File Error:', error);
      Alert.alert('حدث خطأ أثناء فتح الكاميرا أو معالجة الصورة.');
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Button title="📷 افتح الكاميرا" onPress={testCamera} />
      {loading && <ActivityIndicator size="large" color="#0000ff" style={{ margin: 10 }} />}
      {imageUri && <Text style={styles.text}>Captured URI: {imageUri}</Text>}
      {recognizedText !== '' && <Text style={styles.text}>Recognized Text: {recognizedText}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  text: { marginTop: 20, fontSize: 14, textAlign: 'center' },
});
