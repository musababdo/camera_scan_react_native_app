import React, { useState } from 'react';
import { 
  View, 
  Button, 
  TextInput, 
  StyleSheet, 
  Alert, 
  ActivityIndicator, 
  ActionSheetIOS, 
  Platform, 
  ScrollView 
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';

export default function PassportOCRPage() {
  const [fullName, setFullName] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [dateOfIssue, setDateOfIssue] = useState('');
  const [dateOfExpiry, setDateOfExpiry] = useState('');
  const [loading, setLoading] = useState(false);

  // Choose file (Image or PDF)
  const pickFile = async (source: 'camera' | 'gallery' | 'pdf') => {
    try {
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Camera permission denied.');
          return;
        }

        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: false,
          quality: 0.7,
          base64: true,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          const image = result.assets[0];
          if (!image.base64) {
            Alert.alert('The photo was not captured correctly.');
            return;
          }
          processOCR(`data:image/jpg;base64,${image.base64}`);
        }
      } else if (source === 'gallery') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Access to the gallery was denied.');
          return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: false,
          quality: 0.7,
          base64: true,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          const image = result.assets[0];
          if (!image.base64) {
            Alert.alert('The image was not selected correctly.');
            return;
          }
          processOCR(`data:image/jpg;base64,${image.base64}`);
        }
      } else if (source === 'pdf') {
        const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf' });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          const pdfUri = result.assets[0].uri;
          processOCR({
            uri: pdfUri,
            type: 'application/pdf',
            name: result.assets[0].name || 'passport.pdf',
          });
        } else {
          Alert.alert('No PDF file has been selected.');
        }
      }
    } catch (err) {
      console.error(err);
      Alert.alert('An error occurred while selecting the file.', JSON.stringify(err));
    }
  };

  // OCR processing function
  const processOCR = async (file: string | { uri: string; type: string; name: string }) => {
    setLoading(true);
    try {
      const apiKey = 'K83432170988957'; // OCR.space API key
      const formData = new FormData();
      formData.append('language', 'eng');

      if (typeof file === 'string') {
        formData.append('base64Image', file);
      } else {
        formData.append('file', {
          uri: file.uri,
          type: file.type,
          name: file.name,
        } as any);
      }

      const response = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        headers: { apikey: apiKey },
        body: formData,
      });

      const data = await response.json();
      if (data.ParsedResults && data.ParsedResults.length > 0) {
        const text = data.ParsedResults.map((r: any) => r.ParsedText).join('\n');
        console.log('OCR Text:', text);
        Alert.alert('The text has been extracted!');

        // Now, analyze the text to extract data
        extractPassportData(text);
      } else {
        Alert.alert('The text was not extracted.');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('An error occurred during text recognition.', JSON.stringify(err));
    } finally {
      setLoading(false);
    }
  };

  // Extract the full name in general.
  const extractFullName = (lines: string[]) => {
    const nameKeywords = ['Surname', 'Nom', 'given names', 'given name', 'full name', 'name'];
    for (let i = 0; i < lines.length; i++) {
      const lower = lines[i].toLowerCase();
      for (const keyword of nameKeywords) {
        if (lower.includes(keyword) && lines[i + 1]) {
          return lines[i + 1].trim();
        }
      }
    }

    // fallback: the longest line that contains characters
    let candidate = '';
    for (const line of lines) {
      const l = line.trim();
      if (/[A-Za-z]+/.test(l) && l.length > candidate.length) {
        candidate = l;
      }
    }
    return candidate;
  };

  // Request passport number globally
  const extractPassportNumber = (lines: string[]) => {
    const passportRegex = /\b(?:[A-Z]\d{6,10}|[A-Z]{2}\d{7,10}|[A-Z]{2}\s\d{7,10}|L[A-Z0-9]{6,10}|\d{9,10})\b/g;
    for (const line of lines) {
      const match = line.trim().match(passportRegex);
      if (match) return match[0];
    }
    return '';
  };

  // Extract dates in multiple formats
  const extractDates = (lines: string[]) => {
  const dateRegex = /\b(?:\d{1,2}[-\/.]\d{1,2}[-\/.]\d{2,4}|\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}|\d{1,2}\s[A-Z]{3,9}\/?[A-Z]{0,9}\s\d{2,4})\b/g;
  const dates: string[] = [];
  for (const line of lines) {
    const matches = line.toUpperCase().match(dateRegex);
    if (matches) dates.push(...matches);
  }
  return dates;
};


  // Comprehensive passport text analysis
  const extractPassportData = (text: string) => {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);

    const name = extractFullName(lines);
    setFullName(name);

    const passportNo = extractPassportNumber(lines);
    setPassportNumber(passportNo);

    const dates = extractDates(lines);
    setDateOfBirth(dates[0] || '');
    setDateOfIssue(dates[1] || '');
    setDateOfExpiry(dates[2] || '');
  };

  // Open the source selection box
  const openPickerDialog = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Camera', 'Gallery', 'PDF file'],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) pickFile('camera');
          if (buttonIndex === 2) pickFile('gallery');
          if (buttonIndex === 3) pickFile('pdf');
        }
      );
    } else {
      Alert.alert(
        'Select file source',
        '',
        [
          { text: 'Camera', onPress: () => pickFile('camera') },
          { text: 'Gallery', onPress: () => pickFile('gallery') },
          { text: 'PDF file', onPress: () => pickFile('pdf') },
          { text: 'Cancel', style: 'cancel' },
        ],
        { cancelable: true }
      );
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Button title=" Choose an image or PDF 📷" onPress={openPickerDialog} />
      {loading && <ActivityIndicator size="large" color="#0000ff" style={{ margin: 10 }} />}

      <TextInput
        style={styles.textInput}
        placeholder="Full Name"
        value={fullName}
        onChangeText={setFullName}
      />
      <TextInput
        style={styles.textInput}
        placeholder="Passport Number"
        value={passportNumber}
        onChangeText={setPassportNumber}
      />
      <TextInput
        style={styles.textInput}
        placeholder="Date of Birth"
        value={dateOfBirth}
        onChangeText={setDateOfBirth}
      />
      <TextInput
        style={styles.textInput}
        placeholder="Date of Issue"
        value={dateOfIssue}
        onChangeText={setDateOfIssue}
      />
      <TextInput
        style={styles.textInput}
        placeholder="Date of Expiry"
        value={dateOfExpiry}
        onChangeText={setDateOfExpiry}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  textInput: {
    marginTop: 15,
    width: '100%',
    height: 50,
    borderColor: '#ccc',
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 16,
    borderRadius: 5,
  },
});
