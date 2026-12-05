import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Platform,
  ImageBackground,
  StatusBar,
  TextInput,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCart } from '../lib/cart';
import { ADD_ONS } from '../lib/addons';
import { formatPrice } from '../lib/shopify';

const { width, height } = Dimensions.get('window');

// Responsive scaling
const guidelineBaseWidth = 375;
const guidelineBaseHeight = 812;
const scale = (size: number) => (width / guidelineBaseWidth) * size;
const verticalScale = (size: number) => (height / guidelineBaseHeight) * size;
const moderateScale = (size: number, factor = 0.5) =>
  size + (scale(size) - size) * factor;

// Light theme colors
const colors = {
  primary: '#f91a91',
  background: '#f8f5f7',
  cardBg: '#FFFFFF',
  text: '#1c0d15',
  textSecondary: '#6b7280',
  border: '#f3f4f6',
};

// Size options
const sizeOptions = ['Small', 'Medium', 'Large'];

// Add-ons come from lib/addons.ts so every screen agrees on the price.
const addOns = ADD_ONS;


export default function ProductDetailsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  
  // Product data comes entirely from the Shopify-backed screen that navigated
  // here. There are no fallback prices: a missing price renders as unavailable
  // rather than as a made-up number.
  const product = {
    id: (params.id as string) ?? '',
    name: (params.name as string) ?? '',
    price: params.price !== undefined ? Number(params.price) : NaN,
    currency: (params.currency as string) || 'AED',
    rating: params.rating ? Number(params.rating) : 4.8,
    reviews: params.reviews ? Number(params.reviews) : 0,
    description: (params.description as string) || '',
    image: (params.image as string) || '',
  };
  const hasPrice = Number.isFinite(product.price);

  const [selectedSize, setSelectedSize] = useState('Medium');
  const [isFavorite, setIsFavorite] = useState(false);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [personalMessage, setPersonalMessage] = useState('');
  const { addItem } = useCart();

  const toggleAddOn = (addOnId: string) => {
    setSelectedAddOns(prev =>
      prev.includes(addOnId)
        ? prev.filter(id => id !== addOnId)
        : [...prev, addOnId]
    );
  };

  const handleGoBack = () => {
    router.back();
  };

  const handleAddToCart = () => {
    if (!hasPrice) return;
    addItem({
      productId: product.id,
      name: product.name,
      image: product.image,
      price: product.price,
      currency: product.currency,
      size: selectedSize,
      addOns: selectedAddOns.map((id) => {
        const a = addOns.find((x) => x.id === id)!;
        return { id: a.id, name: a.name, price: a.price };
      }),
      quantity: 1,
    });
    router.push('/cart');
  };

  // Calculate total price
  const addOnsTotal = selectedAddOns.reduce((total, id) => {
    const addOn = addOns.find(a => a.id === id);
    return total + (addOn?.price || 0);
  }, 0);
  const totalPrice = product.price + addOnsTotal;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + verticalScale(120) }}
        bounces={false}
      >
        {/* Hero Image Section */}
        <View style={styles.heroContainer}>
          <ImageBackground
            source={{ uri: product.image }}
            style={styles.heroImage}
            resizeMode="cover"
          >
            <LinearGradient
              colors={['rgba(0,0,0,0.4)', 'transparent', 'transparent']}
              style={styles.heroGradient}
            >
              {/* Top Navigation */}
              <View style={[styles.topNav, { paddingTop: insets.top + verticalScale(8) }]}>
                <TouchableOpacity style={styles.glassButton} onPress={handleGoBack}>
                  <MaterialIcons name="arrow-back" size={moderateScale(24)} color="#FFFFFF" />
                </TouchableOpacity>
                <View style={styles.topNavRight}>
                  <TouchableOpacity style={styles.glassButton}>
                    <MaterialIcons name="share" size={moderateScale(24)} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.glassButton}
                    onPress={() => setIsFavorite(!isFavorite)}
                  >
                    <MaterialIcons
                      name={isFavorite ? 'favorite' : 'favorite-border'}
                      size={moderateScale(24)}
                      color={isFavorite ? colors.primary : '#FFFFFF'}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            </LinearGradient>

            {/* Image Pagination */}
            <View style={styles.pagination}>
              <View style={[styles.paginationDot, styles.paginationDotActive]} />
              <View style={styles.paginationDot} />
              <View style={styles.paginationDot} />
            </View>
          </ImageBackground>
        </View>

        {/* Product Details Card */}
        <View style={styles.detailsCard}>
          {/* Title & Price Header */}
          <View style={styles.headerRow}>
            <View style={styles.titleContainer}>
              <Text style={styles.productName}>{product.name}</Text>
              <View style={styles.ratingRow}>
                <MaterialIcons name="star" size={moderateScale(16)} color={colors.primary} />
                <Text style={styles.ratingText}>{product.rating}</Text>
                <Text style={styles.reviewsText}>({product.reviews} Reviews)</Text>
              </View>
            </View>
            <View style={styles.priceContainer}>
              <Text style={styles.priceText}>
                {hasPrice ? formatPrice(totalPrice, product.currency) : 'Price unavailable'}
              </Text>
              <Text style={styles.shippingText}>FREE SHIPPING</Text>
            </View>
          </View>

          {/* Description */}
          <Text style={styles.description}>{product.description}</Text>

          {/* Size Selector */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>SELECT SIZE</Text>
            <View style={styles.sizeOptions}>
              {sizeOptions.map((size) => (
                <TouchableOpacity
                  key={size}
                  style={[
                    styles.sizeButton,
                    selectedSize === size && styles.sizeButtonActive,
                  ]}
                  onPress={() => setSelectedSize(size)}
                >
                  <Text
                    style={[
                      styles.sizeButtonText,
                      selectedSize === size && styles.sizeButtonTextActive,
                    ]}
                  >
                    {size}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Add-ons Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>ADD-ONS</Text>
              <TouchableOpacity>
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.addOnsContainer}
            >
              {addOns.map((addOn) => (
                <TouchableOpacity
                  key={addOn.id}
                  style={[
                    styles.addOnCard,
                    selectedAddOns.includes(addOn.id) && styles.addOnCardActive,
                  ]}
                  onPress={() => toggleAddOn(addOn.id)}
                >
                  <View style={styles.addOnImageContainer}>
                    <Image source={{ uri: addOn.image }} style={styles.addOnImage} />
                  </View>
                  <Text style={styles.addOnName}>{addOn.name}</Text>
                  <Text style={styles.addOnPrice}>+{formatPrice(addOn.price, product.currency)}</Text>
                  <TouchableOpacity
                    style={styles.addOnButton}
                    onPress={() => toggleAddOn(addOn.id)}
                  >
                    <MaterialIcons
                      name={selectedAddOns.includes(addOn.id) ? 'check-circle' : 'add-circle'}
                      size={moderateScale(24)}
                      color={colors.primary}
                    />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Personal Message */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PERSONAL MESSAGE</Text>
            <TextInput
              style={styles.messageInput}
              placeholder="Type your message here..."
              placeholderTextColor="#9ca3af"
              value={personalMessage}
              onChangeText={setPersonalMessage}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>
        </View>
      </ScrollView>

      {/* Fixed Bottom Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + verticalScale(16) }]}>
        <View style={styles.bottomBarContent}>
          <TouchableOpacity style={styles.buyNowButton}>
            <Text style={styles.buyNowText}>Buy Now</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addToCartButton} disabled={!hasPrice} onPress={handleAddToCart}>
            <MaterialIcons name="shopping-bag" size={moderateScale(20)} color="#FFFFFF" />
            <Text style={styles.addToCartText}>Add to Cart</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  heroContainer: {
    height: height * 0.5,
    width: '100%',
  },
  heroImage: {
    flex: 1,
  },
  heroGradient: {
    flex: 1,
  },
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: scale(16),
  },
  topNavRight: {
    flexDirection: 'row',
    gap: scale(8),
  },
  glassButton: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(20),
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  pagination: {
    position: 'absolute',
    bottom: verticalScale(48),
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: scale(6),
  },
  paginationDot: {
    width: moderateScale(6),
    height: moderateScale(6),
    borderRadius: moderateScale(3),
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  paginationDotActive: {
    backgroundColor: '#FFFFFF',
  },
  detailsCard: {
    marginTop: -verticalScale(40),
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: moderateScale(40),
    borderTopRightRadius: moderateScale(40),
    paddingHorizontal: scale(24),
    paddingTop: verticalScale(32),
    minHeight: height * 0.6,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -8 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: verticalScale(16),
  },
  titleContainer: {
    flex: 1,
    paddingRight: scale(16),
  },
  productName: {
    fontSize: moderateScale(28),
    fontWeight: '700',
    color: colors.text,
    fontStyle: 'italic',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: verticalScale(4),
    gap: scale(4),
  },
  ratingText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: colors.text,
  },
  reviewsText: {
    fontSize: moderateScale(14),
    color: colors.textSecondary,
    marginLeft: scale(4),
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  priceText: {
    fontSize: moderateScale(28),
    fontWeight: '800',
    color: colors.primary,
  },
  shippingText: {
    fontSize: moderateScale(10),
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 1,
  },
  description: {
    fontSize: moderateScale(14),
    lineHeight: moderateScale(22),
    color: colors.textSecondary,
    marginBottom: verticalScale(24),
  },
  section: {
    marginBottom: verticalScale(24),
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(16),
  },
  sectionTitle: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 2,
    marginBottom: verticalScale(16),
  },
  viewAllText: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: colors.primary,
  },
  sizeOptions: {
    flexDirection: 'row',
    gap: scale(12),
  },
  sizeButton: {
    flex: 1,
    paddingVertical: verticalScale(14),
    borderRadius: moderateScale(24),
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  sizeButtonText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: colors.text,
  },
  sizeButtonTextActive: {
    color: '#FFFFFF',
  },
  addOnsContainer: {
    gap: scale(16),
    paddingRight: scale(24),
  },
  addOnCard: {
    width: scale(140),
    backgroundColor: colors.background,
    borderRadius: moderateScale(16),
    padding: scale(12),
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  addOnCardActive: {
    borderColor: 'rgba(249, 26, 145, 0.2)',
  },
  addOnImageContainer: {
    width: moderateScale(64),
    height: moderateScale(64),
    borderRadius: moderateScale(12),
    backgroundColor: '#FFFFFF',
    marginBottom: verticalScale(8),
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  addOnImage: {
    width: '100%',
    height: '100%',
  },
  addOnName: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  addOnPrice: {
    fontSize: moderateScale(12),
    fontWeight: '800',
    color: colors.primary,
  },
  addOnButton: {
    marginTop: verticalScale(8),
  },
  messageInput: {
    backgroundColor: colors.background,
    borderRadius: moderateScale(16),
    padding: scale(16),
    fontSize: moderateScale(14),
    color: colors.text,
    minHeight: verticalScale(100),
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: scale(24),
    paddingTop: verticalScale(16),
    ...Platform.select({
      ios: {
        backdropFilter: 'blur(20px)',
      },
    }),
  },
  bottomBarContent: {
    flexDirection: 'row',
    gap: scale(16),
  },
  buyNowButton: {
    flex: 0.4,
    paddingVertical: verticalScale(16),
    borderRadius: moderateScale(24),
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyNowText: {
    fontSize: moderateScale(14),
    fontWeight: '700',
    color: colors.primary,
  },
  addToCartButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: verticalScale(16),
    borderRadius: moderateScale(24),
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(8),
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  addToCartText: {
    fontSize: moderateScale(14),
    fontWeight: '700',
    color: '#FFFFFF',
  },
});