-- ==============================================================================
-- Inkora — Initial Seed Data (Supabase SQL Editor)
-- Safe to run multiple times without creating duplicate rows.
-- ==============================================================================
insert into public.business_settings (id) values (1) on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from public.pickup_locations limit 1) then
    insert into public.pickup_locations (name_en, name_hi, description_en, description_hi, sort_order)
    values
      ('Main Library Gate', 'मुख्य लाइब्रेरी गेट', 'Opposite reading hall entrance desk', 'रीडिंग हॉल प्रवेश द्वार के सामने', 1),
      ('College Canteen Corner', 'कॉलेज कैंटीन कॉर्नर', 'Near tea counter seating area', 'चाय काउंटर बैठक क्षेत्र के पास', 2),
      ('Academic Block A Porch', 'एकेडमिक ब्लॉक A पोर्च', 'Ground floor notice board area', 'भूतल नोटिस बोर्ड के पास', 3),
      ('Campus Main Gate', 'कैंपस मुख्य गेट', 'Near student help booth (no outside home delivery)', 'छात्र सहायता बूथ के पास (होम डिलीवरी नहीं)', 4);
  end if;
end $$;

insert into public.services (
  slug, name_en, name_hi, description_en, description_hi,
  pricing_type, price_own_content_per_page, price_research_per_page,
  fixed_price, minimum_pages, min_order_price, turnaround_en, turnaround_hi, sort_order
)
values
  (
    'handwritten-assignments',
    'Handwritten Assignments',
    'हस्तलिखित असाइनमेंट',
    'Clean, well-structured handwritten assignments on ruled or blank A4 sheets with proper headings, margins, and diagrams. Materials included.',
    'उचित शीर्षक, मार्जिन और आरेख के साथ लाइनिंग या सादे A4 पेज पर साफ़-सुथरे हस्तलिखित असाइनमेंट। सभी सामग्री शामिल है।',
    'hybrid', 12.00, 22.00, null, 4, 60.00, '1–3 days', '1–3 दिन', 1
  ),
  (
    'practical-files',
    'Practical Files',
    'प्रैक्टिकल फ़ाइलें',
    'Complete lab & practical record writing with neat tables, observations, labeled diagrams, and index formatting. Paper & pens included.',
    'साफ़ तालिकाओं, अवलोकनों, नामांकित आरेखों और इंडेक्स फ़ॉर्मेटिंग के साथ प्रैक्टिकल रिकॉर्ड लेखन। पेपर और पेन शामिल।',
    'hybrid', 15.00, 28.00, null, 5, 100.00, '2–4 days', '2–4 दिन', 2
  ),
  (
    'project-files',
    'Project Files',
    'प्रोजेक्ट फ़ाइलें',
    'Structured semester & minor project files with cover formatting, structured chapters, references, and custom quotes for complex topics.',
    'कवर फ़ॉर्मेटिंग, व्यवस्थित अध्यायों और संदर्भों के साथ सेमेस्टर/माइनर प्रोजेक्ट फ़ाइलें। विशेष प्रोजेक्ट के लिए कस्टम कोटेशन।',
    'custom_quote', 18.00, 35.00, null, 10, 200.00, '3–7 days', '3–7 दिन', 3
  )
on conflict (slug) do nothing;

do $$
declare
  v_assignment_id uuid;
  v_practical_id uuid;
begin
  if not exists (select 1 from public.pricing_packages limit 1) then
    select id into v_assignment_id from public.services where slug = 'handwritten-assignments' limit 1;
    select id into v_practical_id from public.services where slug = 'practical-files' limit 1;

    if v_assignment_id is not null and v_practical_id is not null then
      insert into public.pricing_packages (
        service_id, name_en, name_hi, description_en, description_hi,
        included_pages, content_option, fixed_price, sort_order
      )
      values
        (
          v_assignment_id,
          'Quick 10-Page Assignment',
          'त्वरित 10-पेज असाइनमेंट',
          'Bring your own PDF/notes for up to 10 neatly written A4 pages.',
          'अपनी PDF/नोट्स भेजें — 10 साफ़-सुथरे हस्तलिखित A4 पेज।',
          10, 'own_content', 110.00, 1
        ),
        (
          v_practical_id,
          'Standard 15-Page Practical Pack',
          'मानक 15-पेज प्रैक्टिकल पैक',
          'Ideal for mid-semester lab submissions with your own observations.',
          'अपनी प्रयोग सामग्री के साथ मिड-सेमेस्टर प्रैक्टिकल जमा करने के लिए उपयुक्त।',
          15, 'own_content', 210.00, 2
        ),
        (
          v_assignment_id,
          'Guided 10-Page Topic Support',
          'गाइडेड 10-पेज विषय सहयोग',
          'Structured academic research, explanation & neat formatting for 10 pages.',
          '10 पेज के लिए व्यवस्थित रिसर्च, व्याख्या और साफ़ हस्तलेखन।',
          10, 'research_support', 200.00, 3
        );
    end if;
  end if;
end $$;
